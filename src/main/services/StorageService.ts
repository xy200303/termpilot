import { app, safeStorage } from 'electron'
import { t as mt } from '../i18n'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import {
  MCP_DEFAULT_PORT,
  MCP_HOST,
  type Appearance,
  type AuthType,
  type ConnectMode,
  type McpAuditEntry,
  type McpSettings,
  type McpSettingsInput,
  type SessionConfig,
  type SessionInput,
  parseAppearance
} from '../../shared/types'
import { hostKeyOf } from '../../shared/host-key'
import { newConnId } from '../../shared/ids'
import { sanitizeSshOptions, type SshConnectOptions } from '../../shared/ssh-options'

/**
 * 会话存储：userData/termpilot.db（Node 内置 SQLite，WAL）+ safeStorage。
 * 密码和私钥口令只以密文写入 secret_encrypted，明文只活在单次连接的内存里。
 * 旧的 sessions.json 在第一次打开数据库时导入，然后改名为 sessions.json.migrated。
 * ~/.ssh/config 只在创建连接时按需读取（手动导入），这里不回写也不同步——
 * 回写替换文件会让 ACL 继承目录权限，OpenSSH 拒绝权限过宽的 config。
 */
export class StorageService {
  private db: DatabaseSync
  private closed = false
  private launchApp = ''
  private launchArgs: string[] = []
  private localKey: Buffer | null = null
  private sessionsCache: SessionConfig[] | null = null
  private mcpCache: McpSettings | null = null
  private auditWrites = 0

  constructor() {
    const dir = app.getPath('userData')
    mkdirSync(dir, { recursive: true })
    this.db = new DatabaseSync(join(dir, 'termpilot.db'))
    this.db.exec('PRAGMA journal_mode = WAL')
    this.db.exec('PRAGMA busy_timeout = 5000')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        group_name TEXT NOT NULL DEFAULT '',
        mode TEXT NOT NULL,
        host TEXT NOT NULL DEFAULT '',
        port INTEGER NOT NULL DEFAULT 22,
        username TEXT NOT NULL DEFAULT '',
        auth_type TEXT NOT NULL,
        key_path TEXT,
        listen_port INTEGER,
        remark TEXT,
        secret_encrypted TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS mcp_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        enabled INTEGER NOT NULL DEFAULT 0,
        port INTEGER NOT NULL DEFAULT ${MCP_DEFAULT_PORT},
        token_encrypted TEXT,
        confirm_dangerous INTEGER NOT NULL DEFAULT 1
      )
    `)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS appearance (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        app_theme TEXT NOT NULL DEFAULT 'light',
        terminal_theme TEXT NOT NULL DEFAULT 'light'
      )
    `)
    this.ensureColumn('appearance', 'experimental_screenshot', 'INTEGER NOT NULL DEFAULT 0')
    this.ensureColumn('appearance', 'language', "TEXT NOT NULL DEFAULT 'auto'")
    this.ensureColumn('appearance', 'scrollback', 'INTEGER NOT NULL DEFAULT 10000')
    this.ensureColumn('sessions', 'jump_host', 'TEXT')
    this.ensureColumn('sessions', 'jump_port', 'INTEGER')
    this.ensureColumn('sessions', 'jump_username', 'TEXT')
    this.ensureColumn('sessions', 'jump_secret_encrypted', 'TEXT')
    this.ensureColumn('sessions', 'ssh_options', 'TEXT')
    this.ensureColumn('sessions', 'public_id', 'TEXT')
    this.ensureColumn('sessions', 'config_host', 'TEXT')
    this.ensureColumn('sessions', 'protocol', "TEXT NOT NULL DEFAULT 'ssh'")
    this.ensureColumn('sessions', 'serial_path', 'TEXT')
    this.ensureColumn('sessions', 'baud_rate', 'INTEGER')
    this.ensureColumn('sessions', 'data_bits', 'INTEGER')
    this.ensureColumn('sessions', 'stop_bits', 'INTEGER')
    this.ensureColumn('sessions', 'parity', 'TEXT')
    this.ensureColumn('sessions', 'sftp_mode', 'TEXT')
    this.ensureColumn('sessions', 'desktop_options', 'TEXT')
    this.backfillPublicIds()
    this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS sessions_public_id ON sessions(public_id)')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS open_terms (
        id TEXT PRIMARY KEY,
        session_id TEXT,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        remark TEXT NOT NULL DEFAULT '',
        scrollback TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL
      )
    `)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS host_notes (
        host_key TEXT PRIMARY KEY,
        remark TEXT NOT NULL
      )
    `)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS mcp_audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER NOT NULL,
        tool TEXT NOT NULL,
        ok INTEGER NOT NULL,
        detail TEXT NOT NULL DEFAULT ''
      )
    `)
    this.db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS sessions_config_host ON sessions(config_host) WHERE config_host IS NOT NULL'
    )
    this.importLegacyJson(join(dir, 'sessions.json'))
  }

  private backfillPublicIds(): void {
    const rows = this.db.prepare('SELECT id, public_id FROM sessions').all()
    const used = new Set<string>()
    for (const row of rows) {
      const existing = optionalText(row.public_id)
      if (existing) used.add(existing)
    }
    const assign = this.db.prepare('UPDATE sessions SET public_id = ? WHERE id = ?')
    for (const row of rows) {
      if (optionalText(row.public_id)) continue
      let publicId = `conn-${text(row.id).replace(/-/g, '').slice(0, 8)}`
      while (!/^conn-[0-9a-f]{8}$/i.test(publicId) || used.has(publicId)) publicId = newConnId()
      used.add(publicId)
      assign.run(publicId, text(row.id))
    }
  }

  private allocatePublicId(): string {
    for (;;) {
      const publicId = newConnId()
      const taken = this.db.prepare('SELECT 1 FROM sessions WHERE public_id = ?').get(publicId)
      if (!taken) return publicId
    }
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const rows = this.db.prepare(`PRAGMA table_info(${table})`).all()
    if (rows.some((row) => row.name === column)) return
    this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    try {
      this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    } catch {
      /* 忽略退出时检查点异常 */
    }
    this.db.close()
  }

  /** 命令行在窗口没开时用这个路径把应用拉起来。 */
  setLaunch(appPath: string, args: string[]): void {
    this.launchApp = appPath
    this.launchArgs = args
    this.mcpCache = null
  }

  list(): SessionConfig[] {
    if (this.sessionsCache) return this.sessionsCache
    const rows = this.db
      .prepare('SELECT * FROM sessions ORDER BY created_at ASC, rowid ASC')
      .all()
    this.sessionsCache = rows.filter((row) => row.protocol !== 'sunshine').map((row) => this.toPublic(row))
    return this.sessionsCache
  }

  /** 按主机记一句话，同一台机器上的连接共用。空备注会删掉。 */
  listHostNotes(): Record<string, string> {
    const rows = this.db.prepare('SELECT host_key, remark FROM host_notes').all()
    const notes: Record<string, string> = {}
    for (const row of rows) {
      const key = optionalText(row.host_key)
      const remark = optionalText(row.remark)
      if (key && remark) notes[key] = remark
    }
    return notes
  }

  setHostNote(hostKey: string, remark: string): Record<string, string> {
    const key = hostKeyOf(hostKey)
    const note = remark.trim().slice(0, 80)
    if (!note) this.db.prepare('DELETE FROM host_notes WHERE host_key = ?').run(key)
    else if (this.db.prepare('SELECT host_key FROM host_notes WHERE host_key = ?').get(key)) {
      this.db.prepare('UPDATE host_notes SET remark = ? WHERE host_key = ?').run(note, key)
    } else {
      this.db.prepare('INSERT INTO host_notes (host_key, remark) VALUES (?, ?)').run(key, note)
    }
    return this.listHostNotes()
  }

  create(input: SessionInput): SessionConfig {
    const now = Date.now()
    const id = randomUUID()
    this.db
      .prepare(
        `INSERT INTO sessions (
          id, public_id, name, group_name, mode, host, port, username, auth_type,
          key_path, listen_port, remark, secret_encrypted, created_at, updated_at,
          jump_host, jump_port, jump_username, jump_secret_encrypted, ssh_options,
          protocol, serial_path, baud_rate, data_bits, stop_bits, parity, sftp_mode, desktop_options
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        this.allocatePublicId(),
        input.name,
        input.group,
        input.mode,
        input.host,
        input.port,
        input.username,
        input.authType,
        input.keyPath ?? null,
        input.listenPort ?? null,
        input.remark ?? null,
        this.encryptSecret(input.secret) ?? null,
        now,
        now,
        input.jumpHost?.trim() || null,
        input.jumpHost?.trim() ? (input.jumpPort ?? 22) : null,
        input.jumpHost?.trim() ? input.jumpUsername?.trim() || null : null,
        input.jumpHost?.trim() ? (this.encryptSecret(input.jumpSecret) ?? null) : null,
        encodeOptions(input.sshOptions),
        input.protocol ?? 'ssh',
        input.serialPath?.trim() || null,
        input.baudRate ?? null,
        input.dataBits ?? null,
        input.stopBits ?? null,
        input.parity ?? null,
        input.sftpMode ?? null,
        input.desktopOptions ? JSON.stringify(input.desktopOptions) : null
      )
    this.sessionsCache = null
    const saved = this.require(id)
    return saved
  }

  update(id: string, patch: SessionInput): SessionConfig | null {
    const existing = this.db
      .prepare(
        'SELECT id, secret_encrypted, jump_host, jump_port, jump_username, jump_secret_encrypted, ssh_options, protocol, serial_path, baud_rate, data_bits, stop_bits, parity, sftp_mode, desktop_options FROM sessions WHERE id = ?'
      )
      .get(id)
    if (!existing) return null
    const secret =
      patch.secret !== undefined
        ? (this.encryptSecret(patch.secret) ?? null)
        : (existing.secret_encrypted ?? null)
    const jumpHost = (patch.jumpHost !== undefined ? patch.jumpHost : text(existing.jump_host)).trim()
    const jumpSecret = !jumpHost
      ? null
      : patch.jumpSecret !== undefined
        ? (this.encryptSecret(patch.jumpSecret) ?? null)
        : (existing.jump_secret_encrypted ?? null)
    const jumpPort = patch.jumpPort ?? optionalInteger(existing.jump_port) ?? 22
    const jumpUsername = (patch.jumpUsername !== undefined ? patch.jumpUsername : text(existing.jump_username)).trim()
    const sshOptions = patch.sshOptions === undefined ? (existing.ssh_options ?? null) : encodeOptions(patch.sshOptions)
    const protocol = patch.protocol ?? (['telnet', 'serial', 'rdp', 'vnc'].includes(String(existing.protocol)) ? existing.protocol : 'ssh')
    const serialPath = patch.serialPath !== undefined ? patch.serialPath.trim() || null : optionalText(existing.serial_path) ?? null
    const baudRate = patch.baudRate ?? optionalInteger(existing.baud_rate) ?? null
    const dataBits = patch.dataBits ?? optionalInteger(existing.data_bits) ?? null
    const stopBits = patch.stopBits ?? optionalInteger(existing.stop_bits) ?? null
    const parity = patch.parity ?? optionalText(existing.parity) ?? null
    const previousSftpMode = optionalText(existing.sftp_mode)
    const sftpMode =
      patch.sftpMode ??
      (previousSftpMode === 'shared' || previousSftpMode === 'fresh' ? previousSftpMode : null)
    const desktopOptions =
      patch.desktopOptions === undefined ? optionalText(existing.desktop_options) : patch.desktopOptions ? JSON.stringify(patch.desktopOptions) : null
    this.db
      .prepare(
        `UPDATE sessions SET
          name = @name, group_name = @group, mode = @mode, host = @host, port = @port, username = @username,
          auth_type = @authType, key_path = @keyPath, listen_port = @listenPort, remark = @remark,
          secret_encrypted = @secret, updated_at = @updatedAt,
          jump_host = @jumpHost, jump_port = @jumpPort, jump_username = @jumpUsername, jump_secret_encrypted = @jumpSecret,
          ssh_options = @sshOptions, protocol = @protocol, serial_path = @serialPath, baud_rate = @baudRate, data_bits = @dataBits,
          stop_bits = @stopBits, parity = @parity, sftp_mode = @sftpMode, desktop_options = @desktopOptions
        WHERE id = @id`
      )
      .run({
        name: patch.name,
        group: patch.group,
        mode: patch.mode,
        host: patch.host,
        port: patch.port,
        username: patch.username,
        authType: patch.authType,
        keyPath: patch.keyPath ?? null,
        listenPort: patch.listenPort ?? null,
        remark: patch.remark ?? null,
        secret,
        updatedAt: Date.now(),
        jumpHost: jumpHost || null,
        jumpPort: jumpHost ? jumpPort : null,
        jumpUsername: jumpHost ? jumpUsername || null : null,
        jumpSecret,
        sshOptions,
        protocol,
        serialPath,
        baudRate,
        dataBits,
        stopBits,
        parity,
        sftpMode,
        desktopOptions: desktopOptions ?? null,
        id
      })
    this.sessionsCache = null
    const saved = this.require(id)
    return saved
  }

  delete(id: string): boolean {
    this.db.prepare('DELETE FROM open_terms WHERE session_id = ?').run(id)
    const result = this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
    this.sessionsCache = null
    return result.changes > 0
  }

  listOpenTerms(): {
    id: string
    sessionId: string | null
    kind: 'ssh' | 'local'
    title: string
    remark: string
    scrollback: string
  }[] {
    const rows = this.db.prepare('SELECT * FROM open_terms ORDER BY sort_order ASC, rowid ASC').all()
    return rows.flatMap((row) => {
      const kind = row.kind === 'local' ? 'local' : row.kind === 'ssh' ? 'ssh' : null
      if (!kind) return []
      return [
        {
          id: text(row.id),
          sessionId: optionalText(row.session_id) ?? null,
          kind,
          title: text(row.title) || mt('common.window'),
          remark: text(row.remark),
          scrollback: text(row.scrollback)
        }
      ]
    })
  }

  saveOpenTerm(term: {
    id: string
    sessionId: string | null
    kind: 'ssh' | 'local'
    title: string
    remark: string
  }): void {
    const orderRow = this.db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS n FROM open_terms').get()
    const next = integer(orderRow && 'n' in orderRow ? orderRow.n : 0, 0) + 1
    this.db
      .prepare(
        `INSERT INTO open_terms (id, session_id, kind, title, remark, scrollback, sort_order)
         VALUES (?, ?, ?, ?, ?, '', ?)
         ON CONFLICT(id) DO UPDATE SET
           session_id = excluded.session_id,
           kind = excluded.kind,
           title = excluded.title,
           remark = excluded.remark`
      )
      .run(term.id, term.sessionId, term.kind, term.title, term.remark, next)
  }

  /** 存的是界面已经画好的行，不是原始 PTY 流。 */
  saveTermScrollback(id: string, scrollback: string): void {
    this.db.prepare('UPDATE open_terms SET scrollback = ? WHERE id = ?').run(scrollback.slice(-200_000), id)
  }

  forgetOpenTerm(id: string): void {
    this.db.prepare('DELETE FROM open_terms WHERE id = ?').run(id)
  }

  /** 复制一条连接，凭据密文原样带上，不把密码交回界面 */
  duplicate(id: string): SessionConfig | null {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
    if (!row) return null
    const now = Date.now()
    const newId = randomUUID()
    this.db
      .prepare(
        `INSERT INTO sessions (
          id, public_id, name, group_name, mode, host, port, username, auth_type,
          key_path, listen_port, remark, secret_encrypted, created_at, updated_at,
          jump_host, jump_port, jump_username, jump_secret_encrypted, ssh_options,
          protocol, serial_path, baud_rate, data_bits, stop_bits, parity, sftp_mode, desktop_options
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        newId,
        this.allocatePublicId(),
        this.copyName(text(row.name)),
        text(row.group_name),
        row.mode === 'reverse' ? 'reverse' : 'forward',
        text(row.host),
        integer(row.port, 22),
        text(row.username),
        row.auth_type === 'password' ? 'password' : 'key',
        optionalText(row.key_path) ?? null,
        optionalInteger(row.listen_port) ?? null,
        optionalText(row.remark) ?? null,
        typeof row.secret_encrypted === 'string' ? row.secret_encrypted : null,
        now,
        now,
        optionalText(row.jump_host) ?? null,
        optionalInteger(row.jump_port) ?? null,
        optionalText(row.jump_username) ?? null,
        typeof row.jump_secret_encrypted === 'string' ? row.jump_secret_encrypted : null,
        typeof row.ssh_options === 'string' ? row.ssh_options : null,
        ['telnet', 'serial', 'rdp', 'vnc'].includes(String(row.protocol)) ? row.protocol : 'ssh',
        optionalText(row.serial_path) ?? null,
        optionalInteger(row.baud_rate) ?? null,
        optionalInteger(row.data_bits) ?? null,
        optionalInteger(row.stop_bits) ?? null,
        optionalText(row.parity) ?? null,
        optionalText(row.sftp_mode) ?? null,
        optionalText(row.desktop_options) ?? null
      )
    this.sessionsCache = null
    const saved = this.require(newId)
    return saved
  }

  getMcpSettings(): McpSettings {
    if (this.mcpCache) return this.mcpCache
    this.db
      .prepare(
        'INSERT OR IGNORE INTO mcp_config (id, enabled, port, confirm_dangerous) VALUES (1, 0, ?, 1)'
      )
      .run(MCP_DEFAULT_PORT)
    const row = this.db
      .prepare('SELECT enabled, port, token_encrypted, confirm_dangerous FROM mcp_config WHERE id = 1')
      .get()
    if (!row) throw new Error(mt('storage.mcp_missing'))

    let token = this.decryptToken(row.token_encrypted)
    if (!token) {
      token = randomBytes(24).toString('base64url')
      this.db
        .prepare('UPDATE mcp_config SET token_encrypted = ? WHERE id = 1')
        .run(this.encryptSecret(token) ?? null)
    }

    const settings: McpSettings = {
      enabled: flag(row.enabled),
      host: MCP_HOST,
      port: integer(row.port, MCP_DEFAULT_PORT),
      token,
      confirmDangerous: flag(row.confirm_dangerous)
    }
    this.mcpCache = settings
    this.writeMcpFile(settings)
    return settings
  }

  listAudit(limit = 40): McpAuditEntry[] {
    const rows = this.db
      .prepare('SELECT at, tool, ok, detail FROM mcp_audit ORDER BY id DESC LIMIT ?')
      .all(limit)
    return rows.map((row) => ({
      at: integer(row.at, 0),
      tool: text(row.tool),
      ok: flag(row.ok),
      detail: text(row.detail)
    }))
  }

  appendAudit(tool: string, ok: boolean, detail: string): void {
    this.db
      .prepare('INSERT INTO mcp_audit (at, tool, ok, detail) VALUES (?, ?, ?, ?)')
      .run(Date.now(), tool, ok ? 1 : 0, detail.slice(0, 500))
    this.auditWrites += 1
    if (this.auditWrites >= 500) {
      this.auditWrites = 0
      this.pruneAudit()
    }
  }

  getAppearance(): Appearance {
    this.db
      .prepare(`INSERT OR IGNORE INTO appearance (id, app_theme, terminal_theme) VALUES (1, 'light', 'light')`)
      .run()
    const row = this.db
      .prepare('SELECT app_theme, terminal_theme, experimental_screenshot, language, scrollback FROM appearance WHERE id = 1')
      .get()
    return parseAppearance({
      app: row?.app_theme,
      terminal: row?.terminal_theme,
      language: row?.language,
      scrollback: row?.scrollback,
      experimentalScreenshot: flag(row?.experimental_screenshot ?? 0)
    })
  }

  saveAppearance(input: Appearance): Appearance {
    const next = parseAppearance(input)
    this.getAppearance()
    this.db
      .prepare(
        'UPDATE appearance SET app_theme = ?, terminal_theme = ?, language = ?, scrollback = ?, experimental_screenshot = ? WHERE id = 1'
      )
      .run(next.app, next.terminal, next.language, next.scrollback, next.experimentalScreenshot ? 1 : 0)
    return next
  }

  /** 调用记录只留最近 30 天、最多 5000 条，避免长期使用把库撑大。删除后的空闲页由 WAL 复用。 */
  pruneAudit(): void {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
    this.db.prepare('DELETE FROM mcp_audit WHERE at < ?').run(cutoff)
    this.db
      .prepare('DELETE FROM mcp_audit WHERE id NOT IN (SELECT id FROM mcp_audit ORDER BY id DESC LIMIT 5000)')
      .run()
  }

  saveMcpSettings(input: McpSettingsInput): McpSettings {
    if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535) {
      throw new Error(mt('storage.port_range'))
    }
    const token = input.token.trim()
    if (token.length < 16) throw new Error(mt('storage.token_min'))
    this.getMcpSettings()
    this.db
      .prepare(
        `UPDATE mcp_config
         SET enabled = ?, port = ?, token_encrypted = ?, confirm_dangerous = ?
         WHERE id = 1`
      )
      .run(input.enabled ? 1 : 0, input.port, this.encryptSecret(token) ?? null, input.confirmDangerous ? 1 : 0)
    this.mcpCache = null
    return this.getMcpSettings()
  }

  /** 取解密后的凭据，仅供主进程建立 SSH 连接时使用，绝不通过 IPC 返回 */
  getSecret(id: string): string | null {
    return this.readSecret(id, 'secret_encrypted')
  }

  /** 跳板口令。和目标机密码分开存，同样不返回给界面。 */
  getJumpSecret(id: string): string | null {
    return this.readSecret(id, 'jump_secret_encrypted')
  }

  private readSecret(id: string, column: 'secret_encrypted' | 'jump_secret_encrypted'): string | null {
    const row = this.db.prepare(`SELECT ${column} AS secret FROM sessions WHERE id = ?`).get(id)
    const encrypted = row?.secret
    if (typeof encrypted !== 'string' || encrypted.length === 0) return null
    return this.decryptSecret(encrypted)
  }

  private require(id: string): SessionConfig {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
    if (!row) throw new Error(mt('storage.session_missing', { id }))
    return this.toPublic(row)
  }

  private toPublic(row: Record<string, SQLOutputValue>): SessionConfig {
    const auth = row.auth_type === 'password' ? 'password' : 'key'
    const mode: ConnectMode = row.mode === 'reverse' ? 'reverse' : 'forward'
    const protocol = (['telnet', 'serial', 'rdp', 'vnc'].includes(String(row.protocol)) ? row.protocol : 'ssh') as SessionConfig['protocol']
    const parity = optionalText(row.parity)
    return {
      id: text(row.id),
      publicId: text(row.public_id),
      name: text(row.name),
      group: text(row.group_name),
      protocol,
      mode,
      host: text(row.host),
      port: integer(row.port, protocol === 'telnet' ? 23 : protocol === 'rdp' ? 3389 : protocol === 'vnc' ? 5900 : 22),
      username: text(row.username),
      authType: auth satisfies AuthType,
      keyPath: optionalText(row.key_path),
      serialPath: optionalText(row.serial_path),
      baudRate: optionalInteger(row.baud_rate),
      dataBits: optionalInteger(row.data_bits),
      stopBits: optionalInteger(row.stop_bits),
      parity: parity === 'even' || parity === 'odd' || parity === 'mark' || parity === 'space' ? parity : parity === 'none' ? 'none' : undefined,
      listenPort: optionalInteger(row.listen_port),
      remark: optionalText(row.remark),
      hasSecret: typeof row.secret_encrypted === 'string' && row.secret_encrypted.length > 0,
      jumpHost: optionalText(row.jump_host),
      jumpPort: optionalInteger(row.jump_port),
      jumpUsername: optionalText(row.jump_username),
      hasJumpSecret: typeof row.jump_secret_encrypted === 'string' && row.jump_secret_encrypted.length > 0,
      sshOptions: decodeOptions(row.ssh_options),
      sftpMode: row.sftp_mode === 'shared' || row.sftp_mode === 'fresh' ? row.sftp_mode : undefined,
      desktopOptions: decodeDesktopOptions(row.desktop_options),
      createdAt: integer(row.created_at, 0),
      updatedAt: integer(row.updated_at, 0)
    }
  }

  private importLegacyJson(file: string): void {
    if (!existsSync(file)) return
    let parsed: unknown
    try {
      parsed = JSON.parse(readFileSync(file, 'utf-8'))
      if (!Array.isArray(parsed)) throw new Error(mt('storage.sessions_not_array'))
    } catch {
      renameSync(file, `${file}.bak`)
      return
    }

    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO sessions (
        id, name, group_name, mode, host, port, username, auth_type,
        key_path, listen_port, remark, secret_encrypted, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    this.db.exec('BEGIN')
    try {
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue
        const row = item as Record<string, unknown>
        if (typeof row.id !== 'string' || row.id.length === 0) continue
        const now = Date.now()
        const auth = row.authType === 'password' ? 'password' : 'key'
        const mode = row.mode === 'reverse' ? 'reverse' : 'forward'
        insert.run(
          row.id,
          typeof row.name === 'string' ? row.name : mt('common.untitled'),
          typeof row.group === 'string' ? row.group : '',
          mode,
          typeof row.host === 'string' ? row.host : '',
          typeof row.port === 'number' ? row.port : 22,
          typeof row.username === 'string' ? row.username : '',
          auth,
          typeof row.keyPath === 'string' ? row.keyPath : null,
          typeof row.listenPort === 'number' ? row.listenPort : null,
          typeof row.remark === 'string' ? row.remark : null,
          typeof row.secretEncrypted === 'string' ? row.secretEncrypted : null,
          typeof row.createdAt === 'number' ? row.createdAt : now,
          typeof row.updatedAt === 'number' ? row.updatedAt : now
        )
      }
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
    renameSync(file, `${file}.migrated`)
  }

  private copyName(name: string): string {
    const base = name.replace(/ 副本(?: \d+)?$/, '') || name
    const taken = new Set(this.list().map((session) => session.name))
    const first = mt('storage.copy_base', { base })
    if (!taken.has(first)) return first
    let n = 2
    while (taken.has(mt('storage.copy_numbered', { base, n }))) n += 1
    return mt('storage.copy_numbered', { base, n })
  }

  /** 给本机 Agent 自己注册 MCP 用。令牌只写在 userData，不进仓库。 */
  private writeMcpFile(settings: McpSettings): void {
    const file = join(app.getPath('userData'), 'mcp.json')
    writeFileSync(
      file,
      `${JSON.stringify(
        {
          name: 'termpilot',
          url: `http://${settings.host}:${settings.port}/mcp`,
          apiUrl: `http://${settings.host}:${settings.port}/api`,
          token: settings.token,
          enabled: settings.enabled,
          cli: join(app.getPath('userData'), 'bin', process.platform === 'win32' ? 'termpilot.exe' : 'termpilot'),
          app: this.launchApp,
          args: this.launchArgs
        },
        null,
        2
      )}\n`,
      'utf8'
    )
  }

  private encryptSecret(secret?: string): string | undefined {
    if (!secret) return undefined
    if (this.keychainUsable()) return safeStorage.encryptString(secret).toString('base64')
    const key = this.localEncryptionKey()
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const body = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
    return `localv1:${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')}`
  }

  private decryptSecret(value: string): string | null {
    try {
      if (value.startsWith('localv1:')) {
        const payload = Buffer.from(value.slice('localv1:'.length), 'base64url')
        const iv = payload.subarray(0, 12)
        const tag = payload.subarray(12, 28)
        const body = payload.subarray(28)
        const decipher = createDecipheriv('aes-256-gcm', this.localEncryptionKey(), iv)
        decipher.setAuthTag(tag)
        return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8')
      }
      return safeStorage.decryptString(Buffer.from(value, 'base64'))
    } catch {
      return null
    }
  }

  /**
   * Linux 没有钥匙串时 safeStorage 会退到 basic_text（固定口令），比本机密钥文件更弱，
   * 这种情况也当作不可用，直接走 localv1。旧密文仍能由 safeStorage 解出来。
   */
  private keychainUsable(): boolean {
    if (!safeStorage.isEncryptionAvailable()) return false
    if (process.platform !== 'linux') return true
    try {
      return safeStorage.getSelectedStorageBackend() !== 'basic_text'
    } catch {
      return false
    }
  }

  private localEncryptionKey(): Buffer {
    if (this.localKey) return this.localKey
    const file = join(app.getPath('userData'), 'local-secrets.key')
    if (existsSync(file)) {
      const key = readFileSync(file)
      if (key.length !== 32) throw new Error(mt('storage.key_corrupt', { file }))
      this.localKey = key
      return key
    }
    const key = randomBytes(32)
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(file, key, { mode: 0o600 })
    try {
      chmodSync(file, 0o600)
    } catch {
      // Windows 不支持 POSIX 权限；system keychain 正常时不会走到这里
    }
    console.warn(mt('storage.keychain_fallback'))
    this.localKey = key
    return key
  }

  private decryptToken(value: SQLOutputValue): string | null {
    if (typeof value !== 'string' || value.length === 0) return null
    return this.decryptSecret(value)
  }
}

function text(value: SQLOutputValue): string {
  return typeof value === 'string' ? value : ''
}

function optionalText(value: SQLOutputValue): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function integer(value: SQLOutputValue, fallback: number): number {
  if (typeof value === 'number') return value
  if (typeof value === 'bigint') return Number(value)
  return fallback
}

function optionalInteger(value: SQLOutputValue): number | undefined {
  if (typeof value === 'number') return value
  if (typeof value === 'bigint') return Number(value)
  return undefined
}

function flag(value: SQLOutputValue): boolean {
  return value === 1 || value === 1n
}

function encodeOptions(value: SessionInput['sshOptions']): string | null {
  if (!value) return null
  const clean = sanitizeSshOptions(value)
  return clean ? JSON.stringify(clean) : null
}

function decodeOptions(value: SQLOutputValue): SessionConfig['sshOptions'] {
  if (typeof value !== 'string' || value.length === 0) return undefined
  try {
    return sanitizeSshOptions(JSON.parse(value))
  } catch {
    return undefined
  }
}

function decodeDesktopOptions(value: SQLOutputValue): SessionConfig['desktopOptions'] {
  if (typeof value !== 'string' || value.length === 0) return undefined
  try {
    const parsed = JSON.parse(value) as SessionConfig['desktopOptions']
    return parsed && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}
