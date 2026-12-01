import { randomUUID } from 'node:crypto'
import type { ClientChannel } from 'ssh2'
import type { StorageService } from './StorageService'
import { t as mt } from '../i18n'
import type { SshHold, SshPool } from './SshPool'

export interface ExecResult {
  stdout: string
  stderr: string
  exitCode: number | null
  /** 花了多少秒。 */
  duration: number
  timedOut: boolean
  /** stdout 或 stderr 因 maxBytes 被截断时为 true。截断保留开头和结尾。 */
  truncated: boolean
  /** 当开启 background 或超时自动转后台时返回的作业编号。 */
  jobId?: string
  running?: boolean
}

export interface ExecJobPoll {
  jobId: string
  running: boolean
  exitCode: number | null
  duration: number
  stdout: string
  stderr: string
  truncated: boolean
  killed: boolean
}

export interface ExecJobSummary {
  jobId: string
  sessionId: string
  running: boolean
  exitCode: number | null
  duration: number
  killed: boolean
  command: string
}

interface LiveJob {
  jobId: string
  sessionId: string
  command: string
  startedAt: number
  endedAt?: number
  running: boolean
  exitCode: number | null
  killed: boolean
  stdout: string
  stderr: string
  readStdout: number
  readStderr: number
  stream: ClientChannel | null
  waiters: Set<() => void>
}

/** 单条流最多攒多少字符。超出后不再追加，防止输出洪水撑爆内存。 */
const CAP = 1_000_000
/** 最多保留多少个已结束的后台作业记录。 */
const MAX_FINISHED_JOBS = 40

/**
 * 自动化命令通道：在共用 SSH 会话上开独立 exec 通道，不占终端画面，天然并发。
 * stdout/stderr 是原始字节流——不折行、无回显、无 ANSI；退出码来自协议事件，命令一结束就知道。
 * 填了 session 时，cd 和 export 存在远端 ~/.cache/termpilot/exec/ 下，下次同名 session 先回放；
 * 不填则每次都是全新环境。支持原生后台作业（jobId）增量拉取输出与长轮询等待。
 */
export class ExecService {
  /** 每条连接持有一个引用，和终端、文件树共用同一条 SSH 会话。 */
  private conns = new Map<string, Promise<SshHold>>()
  private jobs = new Map<string, LiveJob>()

  constructor(
    private storage: StorageService,
    private sshPool: SshPool
  ) {}

  private hold(sessionId: string): Promise<SshHold> {
    const cached = this.conns.get(sessionId)
    if (cached) return cached
    const session = this.storage.list().find((item) => item.id === sessionId)
    if (!session) throw new Error(mt('exec.connection_deleted'))
    const pending = this.sshPool.acquire(session, this.storage.getSecret(sessionId), this.storage.getJumpSecret(sessionId))
    this.conns.set(sessionId, pending)
    // 底层会话断开时主动丢掉缓存并归还池引用，下次 exec 重新拨号。
    pending
      .then((h) => {
        if (this.conns.get(sessionId) !== pending) {
          h.release()
          return
        }
        h.client.once('close', () => {
          if (this.conns.get(sessionId) === pending) {
            this.conns.delete(sessionId)
            h.release()
          }
        })
      })
      .catch(() => {
        if (this.conns.get(sessionId) === pending) this.conns.delete(sessionId)
      })
    return pending
  }

  /** 释放某条连接持有的共享 SSH 引用（删除、修改连接参数或主动断开时调用）。 */
  close(sessionId: string): void {
    for (const job of this.jobs.values()) {
      if (job.sessionId === sessionId && job.running) {
        this.terminateJob(job)
      }
    }
    const pending = this.conns.get(sessionId)
    if (!pending) return
    this.conns.delete(sessionId)
    void pending.then((h) => h.release()).catch(() => undefined)
  }

  /** 退出应用时释放全部缓存引用。 */
  disposeAll(): void {
    for (const job of this.jobs.values()) {
      if (job.running) this.terminateJob(job)
    }
    for (const sessionId of [...this.conns.keys()]) {
      this.close(sessionId)
    }
  }

  async exec(
    sessionId: string,
    opts: {
      command: string
      session?: string
      prelude?: string
      timeoutMs: number
      maxBytes: number
      promoteOnTimeout?: boolean
    }
  ): Promise<ExecResult> {
    let hold = await this.hold(sessionId)
    try {
      return await this.runOnce(sessionId, hold, opts)
    } catch {
      this.conns.delete(sessionId)
      hold.release()
      hold = await this.hold(sessionId)
      return this.runOnce(sessionId, hold, opts)
    }
  }

  /** 启动后台 exec 作业并立即返回 jobId，后续可增量拉取输出或等待结束。 */
  async startBackground(
    sessionId: string,
    opts: { command: string; session?: string; prelude?: string }
  ): Promise<{ jobId: string; running: boolean }> {
    let hold = await this.hold(sessionId)
    try {
      return await this.spawnBackground(sessionId, hold, opts)
    } catch {
      this.conns.delete(sessionId)
      hold.release()
      hold = await this.hold(sessionId)
      return this.spawnBackground(sessionId, hold, opts)
    }
  }

  async pollJob(
    jobId: string,
    opts: { waitMs?: number; maxBytes?: number; full?: boolean } = {}
  ): Promise<ExecJobPoll> {
    const job = this.jobs.get(jobId.trim())
    if (!job) throw new Error(`Job not found: ${jobId}`)
    const waitMs = Math.max(0, Math.min(60_000, opts.waitMs ?? 0))
    if (job.running && waitMs > 0) {
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer)
          job.waiters.delete(done)
          resolve()
        }
        const timer = setTimeout(done, waitMs)
        job.waiters.add(done)
      })
    }
    const maxBytes = opts.maxBytes ?? 50_000
    const rawOut = opts.full ? job.stdout : job.stdout.slice(job.readStdout)
    const rawErr = opts.full ? job.stderr : job.stderr.slice(job.readStderr)
    job.readStdout = job.stdout.length
    job.readStderr = job.stderr.length
    const out = clipStream(rawOut, maxBytes)
    const err = clipStream(rawErr, maxBytes)
    const end = job.endedAt ?? Date.now()
    return {
      jobId: job.jobId,
      running: job.running,
      exitCode: job.exitCode,
      duration: Math.round(end - job.startedAt) / 1000,
      stdout: out.text,
      stderr: err.text,
      truncated: out.truncated || err.truncated,
      killed: job.killed
    }
  }

  killJob(jobId: string): ExecJobPoll {
    const job = this.jobs.get(jobId.trim())
    if (!job) throw new Error(`Job not found: ${jobId}`)
    if (job.running) this.terminateJob(job)
    const rawOut = job.stdout.slice(job.readStdout)
    const rawErr = job.stderr.slice(job.readStderr)
    job.readStdout = job.stdout.length
    job.readStderr = job.stderr.length
    const out = clipStream(rawOut, 50_000)
    const err = clipStream(rawErr, 50_000)
    const end = job.endedAt ?? Date.now()
    return {
      jobId: job.jobId,
      running: job.running,
      exitCode: job.exitCode,
      duration: Math.round(end - job.startedAt) / 1000,
      stdout: out.text,
      stderr: err.text,
      truncated: out.truncated || err.truncated,
      killed: job.killed
    }
  }

  listJobs(sessionId?: string): ExecJobSummary[] {
    const out: ExecJobSummary[] = []
    for (const job of this.jobs.values()) {
      if (sessionId && job.sessionId !== sessionId) continue
      const end = job.endedAt ?? Date.now()
      out.push({
        jobId: job.jobId,
        sessionId: job.sessionId,
        running: job.running,
        exitCode: job.exitCode,
        duration: Math.round(end - job.startedAt) / 1000,
        killed: job.killed,
        command: job.command.replace(/\s+/g, ' ').trim().slice(0, 120)
      })
    }
    return out
  }

  private spawnBackground(
    sessionId: string,
    hold: SshHold,
    opts: { command: string; session?: string; prelude?: string }
  ): Promise<{ jobId: string; running: boolean }> {
    const name = opts.session?.replace(/[^\w-]/g, '_') || null
    const script = buildScript(name, opts.prelude ?? '', opts.command)
    return new Promise((resolve, reject) => {
      hold.client.exec('command -v bash >/dev/null 2>&1 && exec bash -s || exec sh -s', (error, stream) => {
        if (error) {
          reject(error)
          return
        }
        const job: LiveJob = {
          jobId: `job-${randomUUID().slice(0, 8)}`,
          sessionId,
          command: opts.command,
          startedAt: Date.now(),
          running: true,
          exitCode: null,
          killed: false,
          stdout: '',
          stderr: '',
          readStdout: 0,
          readStderr: 0,
          stream,
          waiters: new Set()
        }
        this.attachJobListeners(job, stream)
        this.jobs.set(job.jobId, job)
        this.pruneFinishedJobs()
        stream.write(script)
        stream.end()
        resolve({ jobId: job.jobId, running: true })
      })
    })
  }

  private attachJobListeners(job: LiveJob, stream: ClientChannel): void {
    stream.on('data', (data: Buffer) => {
      if (job.stdout.length < CAP) job.stdout += data.toString('utf8')
    })
    stream.stderr.on('data', (data: Buffer) => {
      if (job.stderr.length < CAP) job.stderr += data.toString('utf8')
    })
    stream.on('exit', (code: number | null) => {
      job.exitCode = code
    })
    stream.on('error', () => {
      /* close 会跟着来 */
    })
    stream.on('close', () => {
      this.finishJob(job)
    })
  }

  private finishJob(job: LiveJob): void {
    if (!job.running) return
    job.running = false
    job.endedAt = Date.now()
    job.stream = null
    for (const wake of [...job.waiters]) wake()
    job.waiters.clear()
    this.pruneFinishedJobs()
  }

  private terminateJob(job: LiveJob): void {
    job.killed = true
    const stream = job.stream
    if (stream) {
      try {
        stream.signal('TERM')
      } catch {
        /* 远端不支持 signal */
      }
      try {
        stream.close()
        stream.destroy()
      } catch {
        /* 已关闭 */
      }
    }
    this.finishJob(job)
  }

  private pruneFinishedJobs(): void {
    const finished = [...this.jobs.values()]
      .filter((job) => !job.running)
      .sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0))
    while (finished.length > MAX_FINISHED_JOBS) {
      const oldest = finished.shift()
      if (oldest) this.jobs.delete(oldest.jobId)
    }
  }

  private async runOnce(
    sessionId: string,
    hold: SshHold,
    opts: {
      command: string
      session?: string
      prelude?: string
      timeoutMs: number
      maxBytes: number
      promoteOnTimeout?: boolean
    }
  ): Promise<ExecResult> {
    const name = opts.session?.replace(/[^\w-]/g, '_') || null
    const script = buildScript(name, opts.prelude ?? '', opts.command)
    const started = Date.now()
    const raw = await new Promise<{
      stdout: string
      stderr: string
      exitCode: number | null
      timedOut: boolean
      jobId?: string
      running?: boolean
    }>((resolve, reject) => {
      hold.client.exec('command -v bash >/dev/null 2>&1 && exec bash -s || exec sh -s', (error, stream) => {
        if (error) {
          reject(error)
          return
        }
        let stdout = ''
        let stderr = ''
        let exitCode: number | null = null
        let settled = false
        let promoted: LiveJob | null = null

        const timer = setTimeout(() => {
          if (settled) return
          settled = true
          if (opts.promoteOnTimeout) {
            promoted = {
              jobId: `job-${randomUUID().slice(0, 8)}`,
              sessionId,
              command: opts.command,
              startedAt: started,
              running: true,
              exitCode,
              killed: false,
              stdout,
              stderr,
              readStdout: stdout.length,
              readStderr: stderr.length,
              stream,
              waiters: new Set()
            }
            this.jobs.set(promoted.jobId, promoted)
            this.pruneFinishedJobs()
            resolve({
              stdout,
              stderr,
              exitCode: null,
              timedOut: true,
              jobId: promoted.jobId,
              running: true
            })
            return
          }
          try {
            stream.destroy()
          } catch {
            /* 已经断了 */
          }
          resolve({ stdout, stderr, exitCode, timedOut: true })
        }, opts.timeoutMs)

        stream.on('data', (data: Buffer) => {
          const text = data.toString('utf8')
          if (promoted) {
            if (promoted.stdout.length < CAP) promoted.stdout += text
            return
          }
          if (stdout.length < CAP) stdout += text
        })
        stream.stderr.on('data', (data: Buffer) => {
          const text = data.toString('utf8')
          if (promoted) {
            if (promoted.stderr.length < CAP) promoted.stderr += text
            return
          }
          if (stderr.length < CAP) stderr += text
        })
        stream.on('exit', (code: number | null) => {
          if (promoted) promoted.exitCode = code
          else exitCode = code
        })
        stream.on('error', () => {
          /* close 会跟着来 */
        })
        stream.on('close', () => {
          if (promoted) {
            this.finishJob(promoted)
            return
          }
          if (settled) return
          settled = true
          clearTimeout(timer)
          resolve({ stdout, stderr, exitCode, timedOut: false })
        })
        stream.write(script)
        stream.end()
      })
    })
    const out = clipStream(raw.stdout, opts.maxBytes)
    const err = clipStream(raw.stderr, opts.maxBytes)
    return {
      stdout: out.text,
      stderr: err.text,
      exitCode: raw.exitCode,
      duration: Math.round(Date.now() - started) / 1000,
      timedOut: raw.timedOut,
      truncated: out.truncated || err.truncated,
      ...(raw.jobId ? { jobId: raw.jobId, running: raw.running } : {})
    }
  }
}

/**
 * 拼远端脚本。用户命令原样嵌在 { } 组里，stdin 重定向到 /dev/null，
 * 防止命令自己读 stdin 时把脚本后半截吃掉。有 session 名时才回放和
 * 保存环境状态（export -p 和 pwd）；没有就是全新环境，跑完即走。
 */
function buildScript(name: string | null, prelude: string, command: string): string {
  const parts: string[] = []
  if (name) {
    const dir = '$HOME/.cache/termpilot/exec'
    parts.push(
      'S="' + dir + '/' + name + '"',
      'mkdir -p "' + dir + '" 2>/dev/null && chmod 700 "' + dir + '" 2>/dev/null',
      'if [ -f "$S.env" ]; then . "$S.env" 2>/dev/null; fi',
      'if [ -f "$S.pwd" ]; then cd "$(cat "$S.pwd")" 2>/dev/null || true; fi'
    )
  }
  if (prelude.trim()) parts.push(prelude)
  parts.push('{', command, '} < /dev/null')
  if (name) {
    parts.push(
      'rc=$?',
      'export -p > "$S.env" 2>/dev/null && chmod 600 "$S.env" 2>/dev/null',
      'pwd > "$S.pwd" 2>/dev/null',
      'exit $rc'
    )
  }
  return parts.join('\n') + '\n'
}

/** 截断保留开头和结尾，中间注明原长。 */
function clipStream(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false }
  const head = Math.floor(max / 2)
  const tail = max - head
  return {
    text: mt('exec.clip_middle', { head: text.slice(0, head), length: text.length, tail: text.slice(-tail) }),
    truncated: true
  }
}
