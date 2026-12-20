(()=>{var Qo=Object.defineProperty;var Do=(e,n,s)=>n in e?Qo(e,n,{enumerable:!0,configurable:!0,writable:!0,value:s}):e[n]=s;var H=(e,n)=>()=>(n||e((n={exports:{}}).exports,n),n.exports);var ze=(e,n,s)=>Do(e,typeof n!="symbol"?n+"":n,s);var ai=H((ql,oi)=>{var si=`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  callsign TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Recruit',   -- rank
  perms TEXT NOT NULL DEFAULT '{}',       -- per-person permission overrides
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  description TEXT DEFAULT '',
  location TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'container',
  qty_needed INTEGER NOT NULL DEFAULT 1,
  qty_committed INTEGER NOT NULL DEFAULT 0,
  assigned_to TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS countdown_meta (
  event_id TEXT PRIMARY KEY,
  baseline_at INTEGER NOT NULL,
  milestones TEXT NOT NULL DEFAULT '[86400,43200,3600]',
  fired TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rsvps (
  id TEXT PRIMARY KEY,            -- event_id:user_id
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,           -- going | maybe | no
  ship TEXT DEFAULT '',           -- the ship this person brings
  cargo INTEGER DEFAULT 0,        -- 1 = hauling cargo for the mission
  cargo_note TEXT DEFAULT '',     -- what cargo / how much
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,          -- 'crew' or an event id
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,          -- who asked
  title TEXT NOT NULL,            -- what they need
  kind TEXT DEFAULT 'item',       -- ore | item | ship | service | other
  qty REAL DEFAULT 0,
  unit TEXT DEFAULT '',           -- SCU | cSCU | units | aUEC
  location TEXT DEFAULT '',       -- where to bring it
  note TEXT DEFAULT '',
  event_id TEXT DEFAULT '',       -- optional mission it is for
  urgent INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open', -- open | claimed | done | cancelled
  claimed_by TEXT DEFAULT '',
  claimed_at INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS loadouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,          -- who saved it
  ship TEXT NOT NULL,             -- ship name, as in the DPS Calculator
  name TEXT NOT NULL,             -- build name
  note TEXT DEFAULT '',
  fit TEXT NOT NULL DEFAULT '[]', -- [[slot path, "kind|size|part"], ...] changed from stock
  stats TEXT NOT NULL DEFAULT '{}', -- { a, s, b, cost } when saved
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
-- Who is online: one row per crew member, refreshed about once a minute while
-- their app is open and set to Online (see src/logic/presence/presence.js).
CREATE TABLE IF NOT EXISTS presence (
  user_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'offline', -- 'online' | 'offline'
  last_seen INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_rsvps_event ON rsvps(event_id);
CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel, created_at);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_event ON items(event_id);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(starts_at);
`,Jn=class{constructor(){this.db=null,this.saveTimer=null,this.listeners=new Set}init(n){this.db=n,this.db.exec(si),this.all("PRAGMA table_info(users)").map(_=>_.name).includes("perms")||this.db.exec("ALTER TABLE users ADD COLUMN perms TEXT NOT NULL DEFAULT '{}'"),this.all("PRAGMA table_info(items)").map(_=>_.name).includes("created_by")||this.db.exec("ALTER TABLE items ADD COLUMN created_by TEXT DEFAULT ''");let d=this.all("PRAGMA table_info(rsvps)").map(_=>_.name);d.includes("ship")||this.db.exec("ALTER TABLE rsvps ADD COLUMN ship TEXT DEFAULT ''"),d.includes("cargo")||this.db.exec("ALTER TABLE rsvps ADD COLUMN cargo INTEGER DEFAULT 0"),d.includes("cargo_note")||this.db.exec("ALTER TABLE rsvps ADD COLUMN cargo_note TEXT DEFAULT ''"),this.db.exec("UPDATE items SET category = 'container' WHERE category = 'crate'")}persist(){throw new Error("persist() not implemented")}saveNow(){if(clearTimeout(this.saveTimer),this.saveTimer=null,!!this.db)return this.persist(this.db.export())}scheduleSave(n=!0){if(this.saveTimer||(this.saveTimer=setTimeout(()=>this.saveNow(),250)),n==="presence")for(let s of this.presenceListeners||[])s();else if(n)for(let s of this.listeners)s()}onChange(n){this.listeners.add(n)}onPresence(n){this.presenceListeners||(this.presenceListeners=new Set),this.presenceListeners.add(n)}all(n,s=[]){let o=this.db.prepare(n);o.bind(s);let d=[];for(;o.step();)d.push(o.getAsObject());return o.free(),d}get(n,s=[]){return this.all(n,s)[0]||null}run(n,s=[]){this.db.run(n,s),this.scheduleSave()}upsert(n,s){let o=Object.keys(s),d=`INSERT OR REPLACE INTO ${n} (${o.join(",")}) VALUES (${o.map(()=>"?").join(",")})`;this.db.run(d,o.map(_=>s[_])),this.scheduleSave(n==="presence"?"presence":!0)}getSetting(n,s=null){let o=this.get("SELECT value FROM settings WHERE key = ?",[n]);if(!o)return s;try{return JSON.parse(o.value)}catch{return o.value}}setSetting(n,s){this.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",[n,JSON.stringify(s)]),this.scheduleSave(!1)}dropSetting(n){this.db.run("DELETE FROM settings WHERE key = ?",[n]),this.scheduleSave(!1)}close(){this.db&&(this.saveTimer&&this.saveNow(),this.db.close(),this.db=null)}};oi.exports={SqlStore:Jn,SCHEMA:si}});var li=H((In,Ht)=>{var bn=void 0,Sn=function(e){return bn||(bn=new Promise(function(n,s){var o=typeof e<"u"?e:{},d=o.onAbort;o.onAbort=function(t){s(new Error(t)),d&&d(t)},o.postRun=o.postRun||[],o.postRun.push(function(){n(o)}),Ht=void 0;var _;_||(_=typeof o<"u"?o:{});var g=!!globalThis.window,S=!!globalThis.WorkerGlobalScope,p={SQLITE_ABORT:4,SQLITE_ABORT_ROLLBACK:516,SQLITE_ACCESS_EXISTS:0,SQLITE_ACCESS_READ:2,SQLITE_ACCESS_READWRITE:1,SQLITE_ALTER_TABLE:26,SQLITE_ANALYZE:28,SQLITE_ANY:5,SQLITE_ATTACH:24,SQLITE_AUTH:23,SQLITE_AUTH_USER:279,SQLITE_BLOB:4,SQLITE_BUSY:5,SQLITE_BUSY_RECOVERY:261,SQLITE_BUSY_SNAPSHOT:517,SQLITE_BUSY_TIMEOUT:773,SQLITE_CANTOPEN:14,SQLITE_CANTOPEN_CONVPATH:1038,SQLITE_CANTOPEN_DIRTYWAL:1294,SQLITE_CANTOPEN_FULLPATH:782,SQLITE_CANTOPEN_ISDIR:526,SQLITE_CANTOPEN_NOTEMPDIR:270,SQLITE_CANTOPEN_SYMLINK:1550,SQLITE_CARRAY_BLOB:4,SQLITE_CARRAY_DOUBLE:2,SQLITE_CARRAY_INT32:0,SQLITE_CARRAY_INT64:1,SQLITE_CARRAY_TEXT:3,SQLITE_CHECKPOINT_FULL:1,SQLITE_CHECKPOINT_NOOP:-1,SQLITE_CHECKPOINT_PASSIVE:0,SQLITE_CHECKPOINT_RESTART:2,SQLITE_CHECKPOINT_TRUNCATE:3,SQLITE_CONFIG_COVERING_INDEX_SCAN:20,SQLITE_CONFIG_GETMALLOC:5,SQLITE_CONFIG_GETMUTEX:11,SQLITE_CONFIG_GETPCACHE:15,SQLITE_CONFIG_GETPCACHE2:19,SQLITE_CONFIG_HEAP:8,SQLITE_CONFIG_LOG:16,SQLITE_CONFIG_LOOKASIDE:13,SQLITE_CONFIG_MALLOC:4,SQLITE_CONFIG_MEMDB_MAXSIZE:29,SQLITE_CONFIG_MEMSTATUS:9,SQLITE_CONFIG_MMAP_SIZE:22,SQLITE_CONFIG_MULTITHREAD:2,SQLITE_CONFIG_MUTEX:10,SQLITE_CONFIG_PAGECACHE:7,SQLITE_CONFIG_PCACHE:14,SQLITE_CONFIG_PCACHE2:18,SQLITE_CONFIG_PCACHE_HDRSZ:24,SQLITE_CONFIG_PMASZ:25,SQLITE_CONFIG_ROWID_IN_VIEW:30,SQLITE_CONFIG_SCRATCH:6,SQLITE_CONFIG_SERIALIZED:3,SQLITE_CONFIG_SINGLETHREAD:1,SQLITE_CONFIG_SMALL_MALLOC:27,SQLITE_CONFIG_SORTERREF_SIZE:28,SQLITE_CONFIG_SQLLOG:21,SQLITE_CONFIG_STMTJRNL_SPILL:26,SQLITE_CONFIG_URI:17,SQLITE_CONFIG_WIN32_HEAPSIZE:23,SQLITE_CONSTRAINT:19,SQLITE_CONSTRAINT_CHECK:275,SQLITE_CONSTRAINT_COMMITHOOK:531,SQLITE_CONSTRAINT_DATATYPE:3091,SQLITE_CONSTRAINT_FOREIGNKEY:787,SQLITE_CONSTRAINT_FUNCTION:1043,SQLITE_CONSTRAINT_NOTNULL:1299,SQLITE_CONSTRAINT_PINNED:2835,SQLITE_CONSTRAINT_PRIMARYKEY:1555,SQLITE_CONSTRAINT_ROWID:2579,SQLITE_CONSTRAINT_TRIGGER:1811,SQLITE_CONSTRAINT_UNIQUE:2067,SQLITE_CONSTRAINT_VTAB:2323,SQLITE_COPY:0,SQLITE_CORRUPT:11,SQLITE_CORRUPT_INDEX:779,SQLITE_CORRUPT_SEQUENCE:523,SQLITE_CORRUPT_VTAB:267,SQLITE_CREATE_INDEX:1,SQLITE_CREATE_TABLE:2,SQLITE_CREATE_TEMP_INDEX:3,SQLITE_CREATE_TEMP_TABLE:4,SQLITE_CREATE_TEMP_TRIGGER:5,SQLITE_CREATE_TEMP_VIEW:6,SQLITE_CREATE_TRIGGER:7,SQLITE_CREATE_VIEW:8,SQLITE_CREATE_VTABLE:29,SQLITE_DBCONFIG_DEFENSIVE:1010,SQLITE_DBCONFIG_DQS_DDL:1014,SQLITE_DBCONFIG_DQS_DML:1013,SQLITE_DBCONFIG_ENABLE_ATTACH_CREATE:1020,SQLITE_DBCONFIG_ENABLE_ATTACH_WRITE:1021,SQLITE_DBCONFIG_ENABLE_COMMENTS:1022,SQLITE_DBCONFIG_ENABLE_FKEY:1002,SQLITE_DBCONFIG_ENABLE_FTS3_TOKENIZER:1004,SQLITE_DBCONFIG_ENABLE_LOAD_EXTENSION:1005,SQLITE_DBCONFIG_ENABLE_QPSG:1007,SQLITE_DBCONFIG_ENABLE_TRIGGER:1003,SQLITE_DBCONFIG_ENABLE_VIEW:1015,SQLITE_DBCONFIG_FP_DIGITS:1023,SQLITE_DBCONFIG_LEGACY_ALTER_TABLE:1012,SQLITE_DBCONFIG_LEGACY_FILE_FORMAT:1016,SQLITE_DBCONFIG_LOOKASIDE:1001,SQLITE_DBCONFIG_MAINDBNAME:1e3,SQLITE_DBCONFIG_MAX:1023,SQLITE_DBCONFIG_NO_CKPT_ON_CLOSE:1006,SQLITE_DBCONFIG_RESET_DATABASE:1009,SQLITE_DBCONFIG_REVERSE_SCANORDER:1019,SQLITE_DBCONFIG_STMT_SCANSTATUS:1018,SQLITE_DBCONFIG_TRIGGER_EQP:1008,SQLITE_DBCONFIG_TRUSTED_SCHEMA:1017,SQLITE_DBCONFIG_WRITABLE_SCHEMA:1011,SQLITE_DBSTATUS_CACHE_HIT:7,SQLITE_DBSTATUS_CACHE_MISS:8,SQLITE_DBSTATUS_CACHE_SPILL:12,SQLITE_DBSTATUS_CACHE_USED:1,SQLITE_DBSTATUS_CACHE_USED_SHARED:11,SQLITE_DBSTATUS_CACHE_WRITE:9,SQLITE_DBSTATUS_DEFERRED_FKS:10,SQLITE_DBSTATUS_LOOKASIDE_HIT:4,SQLITE_DBSTATUS_LOOKASIDE_MISS_FULL:6,SQLITE_DBSTATUS_LOOKASIDE_MISS_SIZE:5,SQLITE_DBSTATUS_LOOKASIDE_USED:0,SQLITE_DBSTATUS_MAX:13,SQLITE_DBSTATUS_SCHEMA_USED:2,SQLITE_DBSTATUS_STMT_USED:3,SQLITE_DBSTATUS_TEMPBUF_SPILL:13,SQLITE_DELETE:9,SQLITE_DENY:1,SQLITE_DESERIALIZE_FREEONCLOSE:1,SQLITE_DESERIALIZE_READONLY:4,SQLITE_DESERIALIZE_RESIZEABLE:2,SQLITE_DETACH:25,SQLITE_DETERMINISTIC:2048,SQLITE_DIRECTONLY:524288,SQLITE_DONE:101,SQLITE_DROP_INDEX:10,SQLITE_DROP_TABLE:11,SQLITE_DROP_TEMP_INDEX:12,SQLITE_DROP_TEMP_TABLE:13,SQLITE_DROP_TEMP_TRIGGER:14,SQLITE_DROP_TEMP_VIEW:15,SQLITE_DROP_TRIGGER:16,SQLITE_DROP_VIEW:17,SQLITE_DROP_VTABLE:30,SQLITE_EMPTY:16,SQLITE_ERROR:1,SQLITE_ERROR_KEY:1281,SQLITE_ERROR_MISSING_COLLSEQ:257,SQLITE_ERROR_RESERVESIZE:1025,SQLITE_ERROR_RETRY:513,SQLITE_ERROR_SNAPSHOT:769,SQLITE_ERROR_UNABLE:1537,SQLITE_FAIL:3,SQLITE_FCNTL_BEGIN_ATOMIC_WRITE:31,SQLITE_FCNTL_BLOCK_ON_CONNECT:44,SQLITE_FCNTL_BUSYHANDLER:15,SQLITE_FCNTL_CHUNK_SIZE:6,SQLITE_FCNTL_CKPT_DONE:37,SQLITE_FCNTL_CKPT_START:39,SQLITE_FCNTL_CKSM_FILE:41,SQLITE_FCNTL_COMMIT_ATOMIC_WRITE:32,SQLITE_FCNTL_COMMIT_PHASETWO:22,SQLITE_FCNTL_DATA_VERSION:35,SQLITE_FCNTL_EXTERNAL_READER:40,SQLITE_FCNTL_FILESTAT:45,SQLITE_FCNTL_FILE_POINTER:7,SQLITE_FCNTL_GET_LOCKPROXYFILE:2,SQLITE_FCNTL_HAS_MOVED:20,SQLITE_FCNTL_JOURNAL_POINTER:28,SQLITE_FCNTL_LAST_ERRNO:4,SQLITE_FCNTL_LOCKSTATE:1,SQLITE_FCNTL_LOCK_TIMEOUT:34,SQLITE_FCNTL_MMAP_SIZE:18,SQLITE_FCNTL_NULL_IO:43,SQLITE_FCNTL_OVERWRITE:11,SQLITE_FCNTL_PDB:30,SQLITE_FCNTL_PERSIST_WAL:10,SQLITE_FCNTL_POWERSAFE_OVERWRITE:13,SQLITE_FCNTL_PRAGMA:14,SQLITE_FCNTL_RBU:26,SQLITE_FCNTL_RESERVE_BYTES:38,SQLITE_FCNTL_RESET_CACHE:42,SQLITE_FCNTL_ROLLBACK_ATOMIC_WRITE:33,SQLITE_FCNTL_SET_LOCKPROXYFILE:3,SQLITE_FCNTL_SIZE_HINT:5,SQLITE_FCNTL_SIZE_LIMIT:36,SQLITE_FCNTL_SYNC:21,SQLITE_FCNTL_SYNC_OMITTED:8,SQLITE_FCNTL_TEMPFILENAME:16,SQLITE_FCNTL_TRACE:19,SQLITE_FCNTL_VFSNAME:12,SQLITE_FCNTL_VFS_POINTER:27,SQLITE_FCNTL_WAL_BLOCK:24,SQLITE_FCNTL_WIN32_AV_RETRY:9,SQLITE_FCNTL_WIN32_GET_HANDLE:29,SQLITE_FCNTL_WIN32_SET_HANDLE:23,SQLITE_FCNTL_ZIPVFS:25,SQLITE_FINISH:2,SQLITE_FLOAT:2,SQLITE_FORMAT:24,SQLITE_FULL:13,SQLITE_FUNCTION:31,SQLITE_GET_LOCKPROXYFILE:2,SQLITE_IGNORE:2,SQLITE_INDEX_CONSTRAINT_EQ:2,SQLITE_INDEX_CONSTRAINT_FUNCTION:150,SQLITE_INDEX_CONSTRAINT_GE:32,SQLITE_INDEX_CONSTRAINT_GLOB:66,SQLITE_INDEX_CONSTRAINT_GT:4,SQLITE_INDEX_CONSTRAINT_IS:72,SQLITE_INDEX_CONSTRAINT_ISNOT:69,SQLITE_INDEX_CONSTRAINT_ISNOTNULL:70,SQLITE_INDEX_CONSTRAINT_ISNULL:71,SQLITE_INDEX_CONSTRAINT_LE:8,SQLITE_INDEX_CONSTRAINT_LIKE:65,SQLITE_INDEX_CONSTRAINT_LIMIT:73,SQLITE_INDEX_CONSTRAINT_LT:16,SQLITE_INDEX_CONSTRAINT_MATCH:64,SQLITE_INDEX_CONSTRAINT_NE:68,SQLITE_INDEX_CONSTRAINT_OFFSET:74,SQLITE_INDEX_CONSTRAINT_REGEXP:67,SQLITE_INDEX_SCAN_HEX:2,SQLITE_INDEX_SCAN_UNIQUE:1,SQLITE_INNOCUOUS:2097152,SQLITE_INSERT:18,SQLITE_INTEGER:1,SQLITE_INTERNAL:2,SQLITE_INTERRUPT:9,SQLITE_IOCAP_ATOMIC:1,SQLITE_IOCAP_ATOMIC16K:64,SQLITE_IOCAP_ATOMIC1K:4,SQLITE_IOCAP_ATOMIC2K:8,SQLITE_IOCAP_ATOMIC32K:128,SQLITE_IOCAP_ATOMIC4K:16,SQLITE_IOCAP_ATOMIC512:2,SQLITE_IOCAP_ATOMIC64K:256,SQLITE_IOCAP_ATOMIC8K:32,SQLITE_IOCAP_BATCH_ATOMIC:16384,SQLITE_IOCAP_IMMUTABLE:8192,SQLITE_IOCAP_POWERSAFE_OVERWRITE:4096,SQLITE_IOCAP_SAFE_APPEND:512,SQLITE_IOCAP_SEQUENTIAL:1024,SQLITE_IOCAP_SUBPAGE_READ:32768,SQLITE_IOCAP_UNDELETABLE_WHEN_OPEN:2048,SQLITE_IOERR:10,SQLITE_IOERR_ACCESS:3338,SQLITE_IOERR_AUTH:7178,SQLITE_IOERR_BADKEY:8970,SQLITE_IOERR_BEGIN_ATOMIC:7434,SQLITE_IOERR_BLOCKED:2826,SQLITE_IOERR_CHECKRESERVEDLOCK:3594,SQLITE_IOERR_CLOSE:4106,SQLITE_IOERR_CODEC:9226,SQLITE_IOERR_COMMIT_ATOMIC:7690,SQLITE_IOERR_CONVPATH:6666,SQLITE_IOERR_CORRUPTFS:8458,SQLITE_IOERR_DATA:8202,SQLITE_IOERR_DELETE:2570,SQLITE_IOERR_DELETE_NOENT:5898,SQLITE_IOERR_DIR_CLOSE:4362,SQLITE_IOERR_DIR_FSYNC:1290,SQLITE_IOERR_FSTAT:1802,SQLITE_IOERR_FSYNC:1034,SQLITE_IOERR_GETTEMPPATH:6410,SQLITE_IOERR_IN_PAGE:8714,SQLITE_IOERR_LOCK:3850,SQLITE_IOERR_MMAP:6154,SQLITE_IOERR_NOMEM:3082,SQLITE_IOERR_RDLOCK:2314,SQLITE_IOERR_READ:266,SQLITE_IOERR_ROLLBACK_ATOMIC:7946,SQLITE_IOERR_SEEK:5642,SQLITE_IOERR_SHMLOCK:5130,SQLITE_IOERR_SHMMAP:5386,SQLITE_IOERR_SHMOPEN:4618,SQLITE_IOERR_SHMSIZE:4874,SQLITE_IOERR_SHORT_READ:522,SQLITE_IOERR_TRUNCATE:1546,SQLITE_IOERR_UNLOCK:2058,SQLITE_IOERR_VNODE:6922,SQLITE_IOERR_WRITE:778,SQLITE_LAST_ERRNO:4,SQLITE_LIMIT_ATTACHED:7,SQLITE_LIMIT_COLUMN:2,SQLITE_LIMIT_COMPOUND_SELECT:4,SQLITE_LIMIT_EXPR_DEPTH:3,SQLITE_LIMIT_FUNCTION_ARG:6,SQLITE_LIMIT_LENGTH:0,SQLITE_LIMIT_LIKE_PATTERN_LENGTH:8,SQLITE_LIMIT_PARSER_DEPTH:12,SQLITE_LIMIT_SCHEMA:13,SQLITE_LIMIT_SQL_LENGTH:1,SQLITE_LIMIT_TRIGGER_DEPTH:10,SQLITE_LIMIT_TRIGGER_STEPS:14,SQLITE_LIMIT_VARIABLE_NUMBER:9,SQLITE_LIMIT_VDBE_OP:5,SQLITE_LIMIT_WORKER_THREADS:11,SQLITE_LOCKED:6,SQLITE_LOCKED_SHAREDCACHE:262,SQLITE_LOCKED_VTAB:518,SQLITE_LOCK_EXCLUSIVE:4,SQLITE_LOCK_NONE:0,SQLITE_LOCK_PENDING:3,SQLITE_LOCK_RESERVED:2,SQLITE_LOCK_SHARED:1,SQLITE_MISMATCH:20,SQLITE_MISUSE:21,SQLITE_MUTEX_FAST:0,SQLITE_MUTEX_RECURSIVE:1,SQLITE_MUTEX_STATIC_APP1:8,SQLITE_MUTEX_STATIC_APP2:9,SQLITE_MUTEX_STATIC_APP3:10,SQLITE_MUTEX_STATIC_LRU:6,SQLITE_MUTEX_STATIC_LRU2:7,SQLITE_MUTEX_STATIC_MAIN:2,SQLITE_MUTEX_STATIC_MASTER:2,SQLITE_MUTEX_STATIC_MEM:3,SQLITE_MUTEX_STATIC_MEM2:4,SQLITE_MUTEX_STATIC_OPEN:4,SQLITE_MUTEX_STATIC_PMEM:7,SQLITE_MUTEX_STATIC_PRNG:5,SQLITE_MUTEX_STATIC_VFS1:11,SQLITE_MUTEX_STATIC_VFS2:12,SQLITE_MUTEX_STATIC_VFS3:13,SQLITE_NOLFS:22,SQLITE_NOMEM:7,SQLITE_NOTADB:26,SQLITE_NOTFOUND:12,SQLITE_NOTICE:27,SQLITE_NOTICE_RBU:795,SQLITE_NOTICE_RECOVER_ROLLBACK:539,SQLITE_NOTICE_RECOVER_WAL:283,SQLITE_NULL:5,SQLITE_OK:0,SQLITE_OK_LOAD_PERMANENTLY:256,SQLITE_OK_SYMLINK:512,SQLITE_OPEN_AUTOPROXY:32,SQLITE_OPEN_CREATE:4,SQLITE_OPEN_DELETEONCLOSE:8,SQLITE_OPEN_EXCLUSIVE:16,SQLITE_OPEN_EXRESCODE:33554432,SQLITE_OPEN_FULLMUTEX:65536,SQLITE_OPEN_MAIN_DB:256,SQLITE_OPEN_MAIN_JOURNAL:2048,SQLITE_OPEN_MASTER_JOURNAL:16384,SQLITE_OPEN_MEMORY:128,SQLITE_OPEN_NOFOLLOW:16777216,SQLITE_OPEN_NOMUTEX:32768,SQLITE_OPEN_PRIVATECACHE:262144,SQLITE_OPEN_READONLY:1,SQLITE_OPEN_READWRITE:2,SQLITE_OPEN_SHAREDCACHE:131072,SQLITE_OPEN_SUBJOURNAL:8192,SQLITE_OPEN_SUPER_JOURNAL:16384,SQLITE_OPEN_TEMP_DB:512,SQLITE_OPEN_TEMP_JOURNAL:4096,SQLITE_OPEN_TRANSIENT_DB:1024,SQLITE_OPEN_URI:64,SQLITE_OPEN_WAL:524288,SQLITE_PERM:3,SQLITE_PRAGMA:19,SQLITE_PREPARE_DONT_LOG:16,SQLITE_PREPARE_FROM_DDL:32,SQLITE_PREPARE_NORMALIZE:2,SQLITE_PREPARE_NO_VTAB:4,SQLITE_PREPARE_PERSISTENT:1,SQLITE_PROTOCOL:15,SQLITE_RANGE:25,SQLITE_READ:20,SQLITE_READONLY:8,SQLITE_READONLY_CANTINIT:1288,SQLITE_READONLY_CANTLOCK:520,SQLITE_READONLY_DBMOVED:1032,SQLITE_READONLY_DIRECTORY:1544,SQLITE_READONLY_RECOVERY:264,SQLITE_READONLY_ROLLBACK:776,SQLITE_RECURSIVE:33,SQLITE_REINDEX:27,SQLITE_REPLACE:5,SQLITE_RESULT_SUBTYPE:16777216,SQLITE_ROLLBACK:1,SQLITE_ROW:100,SQLITE_SAVEPOINT:32,SQLITE_SCANSTAT_COMPLEX:1,SQLITE_SCANSTAT_EST:2,SQLITE_SCANSTAT_EXPLAIN:4,SQLITE_SCANSTAT_NAME:3,SQLITE_SCANSTAT_NCYCLE:7,SQLITE_SCANSTAT_NLOOP:0,SQLITE_SCANSTAT_NVISIT:1,SQLITE_SCANSTAT_PARENTID:6,SQLITE_SCANSTAT_SELECTID:5,SQLITE_SCHEMA:17,SQLITE_SELECT:21,SQLITE_SELFORDER1:33554432,SQLITE_SERIALIZE_NOCOPY:1,SQLITE_SETLK_BLOCK_ON_CONNECT:1,SQLITE_SET_LOCKPROXYFILE:3,SQLITE_SHM_EXCLUSIVE:8,SQLITE_SHM_LOCK:2,SQLITE_SHM_NLOCK:8,SQLITE_SHM_SHARED:4,SQLITE_SHM_UNLOCK:1,SQLITE_STATUS_MALLOC_COUNT:9,SQLITE_STATUS_MALLOC_SIZE:5,SQLITE_STATUS_MEMORY_USED:0,SQLITE_STATUS_PAGECACHE_OVERFLOW:2,SQLITE_STATUS_PAGECACHE_SIZE:7,SQLITE_STATUS_PAGECACHE_USED:1,SQLITE_STATUS_PARSER_STACK:6,SQLITE_STATUS_SCRATCH_OVERFLOW:4,SQLITE_STATUS_SCRATCH_SIZE:8,SQLITE_STATUS_SCRATCH_USED:3,SQLITE_STMTSTATUS_AUTOINDEX:3,SQLITE_STMTSTATUS_FILTER_HIT:8,SQLITE_STMTSTATUS_FILTER_MISS:7,SQLITE_STMTSTATUS_FULLSCAN_STEP:1,SQLITE_STMTSTATUS_MEMUSED:99,SQLITE_STMTSTATUS_REPREPARE:5,SQLITE_STMTSTATUS_RUN:6,SQLITE_STMTSTATUS_SORT:2,SQLITE_STMTSTATUS_VM_STEP:4,SQLITE_SUBTYPE:1048576,SQLITE_SYNC_DATAONLY:16,SQLITE_SYNC_FULL:3,SQLITE_SYNC_NORMAL:2,SQLITE_TESTCTRL_ALWAYS:13,SQLITE_TESTCTRL_ASSERT:12,SQLITE_TESTCTRL_ATOF:34,SQLITE_TESTCTRL_BENIGN_MALLOC_HOOKS:10,SQLITE_TESTCTRL_BITVEC_TEST:8,SQLITE_TESTCTRL_BYTEORDER:22,SQLITE_TESTCTRL_EXPLAIN_STMT:19,SQLITE_TESTCTRL_EXTRA_SCHEMA_CHECKS:29,SQLITE_TESTCTRL_FAULT_INSTALL:9,SQLITE_TESTCTRL_FIRST:5,SQLITE_TESTCTRL_FK_NO_ACTION:7,SQLITE_TESTCTRL_GETOPT:16,SQLITE_TESTCTRL_IMPOSTER:25,SQLITE_TESTCTRL_INTERNAL_FUNCTIONS:17,SQLITE_TESTCTRL_ISINIT:23,SQLITE_TESTCTRL_ISKEYWORD:16,SQLITE_TESTCTRL_JSON_SELFCHECK:14,SQLITE_TESTCTRL_LAST:34,SQLITE_TESTCTRL_LOCALTIME_FAULT:18,SQLITE_TESTCTRL_LOGEST:33,SQLITE_TESTCTRL_NEVER_CORRUPT:20,SQLITE_TESTCTRL_ONCE_RESET_THRESHOLD:19,SQLITE_TESTCTRL_OPTIMIZATIONS:15,SQLITE_TESTCTRL_PARSER_COVERAGE:26,SQLITE_TESTCTRL_PENDING_BYTE:11,SQLITE_TESTCTRL_PRNG_RESET:7,SQLITE_TESTCTRL_PRNG_RESTORE:6,SQLITE_TESTCTRL_PRNG_SAVE:5,SQLITE_TESTCTRL_PRNG_SEED:28,SQLITE_TESTCTRL_RESERVE:14,SQLITE_TESTCTRL_RESULT_INTREAL:27,SQLITE_TESTCTRL_SCRATCHMALLOC:17,SQLITE_TESTCTRL_SEEK_COUNT:30,SQLITE_TESTCTRL_SORTER_MMAP:24,SQLITE_TESTCTRL_TRACEFLAGS:31,SQLITE_TESTCTRL_TUNE:32,SQLITE_TESTCTRL_USELONGDOUBLE:34,SQLITE_TESTCTRL_VDBE_COVERAGE:21,SQLITE_TEXT:3,SQLITE_TOOBIG:18,SQLITE_TRACE_CLOSE:8,SQLITE_TRACE_PROFILE:2,SQLITE_TRACE_ROW:4,SQLITE_TRACE_STMT:1,SQLITE_TRANSACTION:22,SQLITE_TXN_NONE:0,SQLITE_TXN_READ:1,SQLITE_TXN_WRITE:2,SQLITE_UPDATE:23,SQLITE_UTF16:4,SQLITE_UTF16BE:3,SQLITE_UTF16LE:2,SQLITE_UTF16_ALIGNED:8,SQLITE_UTF8:1,SQLITE_UTF8_ZT:16,SQLITE_VERSION_NUMBER:3054001,SQLITE_VTAB_CONSTRAINT_SUPPORT:1,SQLITE_VTAB_DIRECTONLY:3,SQLITE_VTAB_INNOCUOUS:2,SQLITE_VTAB_USES_ALL_SCHEMAS:4,SQLITE_WARNING:28,SQLITE_WARNING_AUTOINDEX:284,SQLITE_WIN32_DATA_DIRECTORY_TYPE:1,SQLITE_WIN32_TEMP_DIRECTORY_TYPE:2,SQLITE_XFER:1},P="SQLITE_ABORT SQLITE_ABORT_ROLLBACK SQLITE_AUTH SQLITE_AUTH_USER SQLITE_BUSY SQLITE_BUSY_RECOVERY SQLITE_BUSY_SNAPSHOT SQLITE_BUSY_TIMEOUT SQLITE_CANTOPEN SQLITE_CANTOPEN_CONVPATH SQLITE_CANTOPEN_DIRTYWAL SQLITE_CANTOPEN_FULLPATH SQLITE_CANTOPEN_ISDIR SQLITE_CANTOPEN_NOTEMPDIR SQLITE_CANTOPEN_SYMLINK SQLITE_CONSTRAINT SQLITE_CONSTRAINT_CHECK SQLITE_CONSTRAINT_COMMITHOOK SQLITE_CONSTRAINT_DATATYPE SQLITE_CONSTRAINT_FOREIGNKEY SQLITE_CONSTRAINT_FUNCTION SQLITE_CONSTRAINT_NOTNULL SQLITE_CONSTRAINT_PINNED SQLITE_CONSTRAINT_PRIMARYKEY SQLITE_CONSTRAINT_ROWID SQLITE_CONSTRAINT_TRIGGER SQLITE_CONSTRAINT_UNIQUE SQLITE_CONSTRAINT_VTAB SQLITE_CORRUPT SQLITE_CORRUPT_INDEX SQLITE_CORRUPT_SEQUENCE SQLITE_CORRUPT_VTAB SQLITE_DONE SQLITE_EMPTY SQLITE_ERROR SQLITE_ERROR_KEY SQLITE_ERROR_MISSING_COLLSEQ SQLITE_ERROR_RESERVESIZE SQLITE_ERROR_RETRY SQLITE_ERROR_SNAPSHOT SQLITE_ERROR_UNABLE SQLITE_FORMAT SQLITE_FULL SQLITE_INTERNAL SQLITE_INTERRUPT SQLITE_IOERR SQLITE_IOERR_ACCESS SQLITE_IOERR_AUTH SQLITE_IOERR_BADKEY SQLITE_IOERR_BEGIN_ATOMIC SQLITE_IOERR_BLOCKED SQLITE_IOERR_CHECKRESERVEDLOCK SQLITE_IOERR_CLOSE SQLITE_IOERR_CODEC SQLITE_IOERR_COMMIT_ATOMIC SQLITE_IOERR_CONVPATH SQLITE_IOERR_CORRUPTFS SQLITE_IOERR_DATA SQLITE_IOERR_DELETE SQLITE_IOERR_DELETE_NOENT SQLITE_IOERR_DIR_CLOSE SQLITE_IOERR_DIR_FSYNC SQLITE_IOERR_FSTAT SQLITE_IOERR_FSYNC SQLITE_IOERR_GETTEMPPATH SQLITE_IOERR_IN_PAGE SQLITE_IOERR_LOCK SQLITE_IOERR_MMAP SQLITE_IOERR_NOMEM SQLITE_IOERR_RDLOCK SQLITE_IOERR_READ SQLITE_IOERR_ROLLBACK_ATOMIC SQLITE_IOERR_SEEK SQLITE_IOERR_SHMLOCK SQLITE_IOERR_SHMMAP SQLITE_IOERR_SHMOPEN SQLITE_IOERR_SHMSIZE SQLITE_IOERR_SHORT_READ SQLITE_IOERR_TRUNCATE SQLITE_IOERR_UNLOCK SQLITE_IOERR_VNODE SQLITE_IOERR_WRITE SQLITE_LOCKED SQLITE_LOCKED_SHAREDCACHE SQLITE_LOCKED_VTAB SQLITE_MISMATCH SQLITE_MISUSE SQLITE_NOLFS SQLITE_NOMEM SQLITE_NOTADB SQLITE_NOTFOUND SQLITE_NOTICE SQLITE_NOTICE_RBU SQLITE_NOTICE_RECOVER_ROLLBACK SQLITE_NOTICE_RECOVER_WAL SQLITE_PERM SQLITE_PROTOCOL SQLITE_RANGE SQLITE_READONLY SQLITE_READONLY_CANTINIT SQLITE_READONLY_CANTLOCK SQLITE_READONLY_DBMOVED SQLITE_READONLY_DIRECTORY SQLITE_READONLY_RECOVERY SQLITE_READONLY_ROLLBACK SQLITE_ROW SQLITE_SCHEMA SQLITE_TOOBIG SQLITE_WARNING SQLITE_WARNING_AUTOINDEX".split(" ");_.onRuntimeInitialized=function(){function t(f,w){ni(f,w instanceof Error?w.message:String(w),-1)}function i(f,w){switch(typeof w){case"boolean":ko(f,w?1:0);break;case"number":No(f,w);break;case"string":Ao(f,w,le(w),-1);break;case"object":if(w===null)ti(f);else if(w.length!=null){var O=pn(w.length);W.set(w,O),Oo(f,O,w.length,-1),ct(O)}else ni(f,"Wrong API use : tried to return a value of an unknown type ("+w+").",-1);break;default:ti(f)}}function c(f,w){for(var O=[],Q=0;Q<f;Q+=1){var U=Ue(w+4*Q,"i32"),F=Io(U);if(F===1||F===2)U=Ro(U);else if(F===3)F=ei(U),U=Lo(U),U=j(U,F,!0);else if(F===4){F=U,U=ei(F),F=yo(F);for(var q=new Uint8Array(U),re=0;re<U;re+=1)q[re]=W[F+re];U=q}else U=null;O.push(U)}return O}function a(f,w){this.Xa=f,this.db=w,this.Va=1,this.Hb=[]}function m(f,w){if(this.db=w,this.xb=Tt(f),this.xb===null)throw Error("Unable to allocate memory for the SQL string");this.Cb=this.xb,this.ib=this.Nb=null}function E(f){this.filename="dbfile_"+(4294967295*Math.random()>>>0),f!=null&&Br(this.filename,f),this.handleError(Ve(this.filename,v)),this.db=Ue(v,"i32"),$&&vo(this.db),this.Eb={},this.eb=new Map}function y(f,w){return f.replace(/[A-Z]/g,function(O){return O.toLowerCase()})+":"+w}function M(f){f.forEach(En)}var $=_.useOldExtensionFunctions!==!1,v=ut(4),R=_.cwrap,ne={};P.forEach(function(f){ne[p[f]]=f});var Ve=R("sqlite3_open","number",["string","number"]),jt=R("sqlite3_close_v2","number",["number"]),Tn=R("sqlite3_backup_init","number",["number","string","number","string"]),Gt=R("sqlite3_backup_step","number",["number","number"]),dt=R("sqlite3_backup_finish","number",["number"]),gn=R("sqlite3_exec","number",["number","number","number","number","number"]),Re=R("sqlite3_changes","number",["number"]),ro=R("sqlite3_sql","string",["number"]),io=R("sqlite3_normalized_sql","string",["number"]),Kn=R("sqlite3_prepare_v2","number",["number","number","number","number","number"]),so=R("sqlite3_bind_text","number",["number","number","number","number","number"]),Vr=R("sqlite3_bind_blob","number",["number","number","number","number","number"]),oo=R("sqlite3_bind_double","number",["number","number","number"]),ao=R("sqlite3_bind_int","number",["number","number","number"]),Jr=R("sqlite3_bind_int64","number",["number","number","number"]),lo=typeof R("sqlite3_memory_used","number",[])()=="bigint",co=R("sqlite3_bind_parameter_index","number",["number","string"]),uo=R("sqlite3_step","number",["number"]),bt=R("sqlite3_errmsg","string",["number"]),_o=R("sqlite3_extended_errcode","number",["number"]),ho=R("sqlite3_column_count","number",["number"]),fo=R("sqlite3_data_count","number",["number"]),mo=R("sqlite3_column_double","number",["number","number"]),Eo=R("sqlite3_column_text","number",["number","number"]),po=R("sqlite3_column_blob","number",["number","number"]),zr=R("sqlite3_column_bytes","number",["number","number"]),wo=R("sqlite3_column_type","number",["number","number"]),To=R("sqlite3_column_name","string",["number","number"]),go=R("sqlite3_reset","number",["number"]),bo=R("sqlite3_clear_bindings","number",["number"]),So=R("sqlite3_finalize","number",["number"]),Zr=R("sqlite3_create_function_v2","number","number string number number number number number number number".split(" ")),Io=R("sqlite3_value_type","number",["number"]),ei=R("sqlite3_value_bytes","number",["number"]),Lo=R("sqlite3_value_text","number",["number"]),yo=R("sqlite3_value_blob","number",["number"]),Ro=R("sqlite3_value_double","number",["number"]),No=R("sqlite3_result_double","",["number","number"]),ti=R("sqlite3_result_null","",["number"]),Ao=R("sqlite3_result_text","",["number","string","number","number"]),Oo=R("sqlite3_result_blob","",["number","number","number","number"]),ko=R("sqlite3_result_int","",["number","number"]),ni=R("sqlite3_result_error","",["number","string","number"]),ri=R("sqlite3_aggregate_context","number",["number","number"]),vo=R("RegisterExtensionFunctions","number",["number"]),ii=R("sqlite3_update_hook","number",["number","number","number"]);a.prototype.bind=function(f){if(!this.Xa)throw"Statement closed";return this.reset(),Array.isArray(f)?this.ec(f):f!=null&&typeof f=="object"?this.fc(f):!0},a.prototype.step=function(){if(!this.Xa)throw"Statement closed";this.Va=1;var f=uo(this.Xa);switch(f){case 100:return!0;case 101:return!1;default:throw this.db.handleError(f)}},a.prototype.Wb=function(f){return f==null&&(f=this.Va,this.Va+=1),mo(this.Xa,f)},a.prototype.tc=function(f){if(f==null&&(f=this.Va,this.Va+=1),typeof BigInt!="function")throw Error("BigInt is not supported");return BigInt(this.Xb(f))},a.prototype.Xb=function(f){f==null&&(f=this.Va,this.Va+=1);var w=Eo(this.Xa,f);return f=zr(this.Xa,f),j(w,f,!0)},a.prototype.getBlob=function(f){f==null&&(f=this.Va,this.Va+=1);var w=zr(this.Xa,f);f=po(this.Xa,f);for(var O=new Uint8Array(w),Q=0;Q<w;Q+=1)O[Q]=W[f+Q];return O},a.prototype.get=function(f,w){w=w||{},f!=null&&this.bind(f)&&this.step(),f=[];for(var O=fo(this.Xa),Q=0;Q<O;Q+=1)switch(wo(this.Xa,Q)){case 1:var U=w.useBigInt?this.tc(Q):this.Wb(Q);f.push(U);break;case 2:f.push(this.Wb(Q));break;case 3:f.push(this.Xb(Q));break;case 4:f.push(this.getBlob(Q));break;default:f.push(null)}return f},a.prototype.Lb=function(){for(var f=[],w=ho(this.Xa),O=0;O<w;O+=1)f.push(To(this.Xa,O));return f},a.prototype.Vb=function(f,w){var O=this.get(f,w);return f=this.Lb(),Object.fromEntries(f.map(function(Q,U){return[Q,O[U]]}))},a.prototype.xc=function(){return ro(this.Xa)},a.prototype.uc=function(){return io(this.Xa)},a.prototype.run=function(f){return f!=null&&this.bind(f),this.step(),this.reset()},a.prototype.jc=function(f,w){w==null&&(w=this.Va,this.Va+=1);var O=Tt(f);this.Hb.push(O),this.db.handleError(so(this.Xa,w,O,le(f),0))},a.prototype.dc=function(f,w){w==null&&(w=this.Va,this.Va+=1);var O=pn(f.length);W.set(f,O),this.Hb.push(O),this.db.handleError(Vr(this.Xa,w,O,f.length,0))},a.prototype.Rb=function(f,w){w==null&&(w=this.Va,this.Va+=1),this.db.handleError((f===(f|0)?ao:oo)(this.Xa,w,f))},a.prototype.cc=function(f,w){if(w==null&&(w=this.Va,this.Va+=1),BigInt.asIntN(64,f)!==f)throw new RangeError("BigInt value is out of range for a 64-bit integer: "+f);f=lo?Jr(this.Xa,w,f):Jr(this.Xa,w,Number(BigInt.asIntN(32,f)),Number(f>>BigInt(32))),this.db.handleError(f)},a.prototype.hc=function(f){f==null&&(f=this.Va,this.Va+=1),Vr(this.Xa,f,0,0,0)},a.prototype.Sb=function(f,w){switch(w==null&&(w=this.Va,this.Va+=1),typeof f){case"string":this.jc(f,w);return;case"number":this.Rb(f,w);return;case"bigint":this.cc(f,w);return;case"boolean":this.Rb(f+0,w);return;case"object":if(f===null){this.hc(w);return}if(f.length!=null){this.dc(f,w);return}}throw"Wrong API use : tried to bind a value of an unknown type ("+f+")."},a.prototype.fc=function(f){var w=this;return Object.keys(f).forEach(function(O){var Q=co(w.Xa,O);Q!==0&&w.Sb(f[O],Q)}),!0},a.prototype.ec=function(f){for(var w=0;w<f.length;w+=1)this.Sb(f[w],w+1);return!0},a.prototype.reset=function(){return this.Kb(),bo(this.Xa)===0&&go(this.Xa)===0},a.prototype.Kb=function(){for(var f;(f=this.Hb.pop())!==void 0;)ct(f)},a.prototype.mb=function(){this.Kb();var f=So(this.Xa)===0;return delete this.db.Eb[this.Xa],this.Xa=0,f},m.prototype.next=function(){if(this.xb===null)return{done:!0};if(this.ib!==null&&(this.ib.mb(),this.ib=null),!this.db.db)throw this.yb(),Error("Database closed");var f=Bt(),w=ut(4);$t(v),$t(w);try{this.db.handleError(Kn(this.db.db,this.Cb,-1,v,w)),this.Cb=Ue(w,"i32");var O=Ue(v,"i32");return O===0?(this.yb(),{done:!0}):(this.ib=new a(O,this.db),this.db.Eb[O]=this.ib,{value:this.ib,done:!1})}catch(Q){throw this.Nb=j(this.Cb),this.yb(),Q}finally{qt(f)}},m.prototype.yb=function(){ct(this.xb),this.xb=null},m.prototype.return=function(){return this.ib!==null&&(this.ib.mb(),this.ib=null),this.yb(),{done:!0}},m.prototype.vc=function(){return this.Nb!==null?this.Nb:j(this.Cb)},typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"&&(m.prototype[Symbol.iterator]=function(){return this}),E.prototype.run=function(f,w){if(!this.db)throw"Database closed";if(w){f=this.Ob(f,w);try{f.step()}finally{f.mb()}}else{f=Tt(f);try{this.handleError(gn(this.db,f,0,0,v))}finally{ct(f)}}return this},E.prototype.exec=function(f,w,O){if(!this.db)throw"Database closed";var Q=Bt(),U=null,F=null,q=null;try{q=F=Tt(f);var re=ut(4);for(f=[];Ue(q,"i8")!==0;){$t(v),$t(re),this.handleError(Kn(this.db,q,-1,v,re));var Me=Ue(v,"i32");if(q=Ue(re,"i32"),Me!==0){var V=null;for(U=new a(Me,this),w!=null&&U.bind(w);U.step();)V===null&&(V={columns:U.Lb(),values:[]},f.push(V)),V.values.push(U.get(null,O));U.mb()}}return f}catch(de){throw U&&U.mb(),de}finally{F&&ct(F),qt(Q)}},E.prototype.qc=function(f,w,O,Q,U){typeof w=="function"&&(Q=O,O=w,w=void 0),f=this.Ob(f,w);try{for(;f.step();)O(f.Vb(null,U))}finally{f.mb()}if(typeof Q=="function")return Q()},E.prototype.Ob=function(f,w){f=Tt(f);try{$t(v),this.handleError(Kn(this.db,f,-1,v,0))}finally{ct(f)}if(f=Ue(v,"i32"),f===0)throw"Nothing to prepare";var O=new a(f,this);return w!=null&&O.bind(w),this.Eb[f]=O},E.prototype.Ac=function(f){return new m(f,this)},E.prototype.sc=function(){if(!this.db)throw Error("Database closed");var f=this.filename+"_export";Br(f,[]);var w=0,O=0;try{var Q=l(f).node,U=null,F=Q.Ta.write;Q.Ta=Object.create(Q.Ta),Q.Ta.write=function(Me,V,de,Je,Pe){return U===null?F(Me,V,de,Je,Pe):(Q.Ya.set(V.subarray(de,de+Je),Pe),Q.Za=Math.max(Q.Za,Pe+Je),Je)};var q=Ve(f,v);if(w=Ue(v,"i32"),q!==0||(O=Tn(w,"main",this.db,"main"),O===0))throw Error(bt(w));if(q=Gt(O,0),q===0){var re=this.exec("PRAGMA main.page_count; PRAGMA main.page_size");U=new Uint8Array(re[0].values[0][0]*re[1].values[0][0]),Q.Ya=U,q=Gt(O,-1)}if(q===5||q===6)throw Error("Unable to export: SQLite is busy or locked. Finish active write transactions before exporting.");if(q!==101||(q=dt(O),O=0,q!==0)||(q=jt(w),q!==0))throw Error(bt(w));return w=0,U=new Uint8Array(Q.Ya.buffer,Q.Ya.byteOffset,Q.Za),U.length>0&&(U[18]=1,U[19]=1),U}finally{O!==0&&dt(O),w!==0&&jt(w),Fn("/"+f)}},E.prototype.close=function(){this.db!==null&&(Object.values(this.Eb).forEach(function(f){f.mb()}),this.eb.forEach(M),this.eb.clear(),this.ob&&(En(this.ob),this.ob=void 0),this.handleError(jt(this.db)),Fn("/"+this.filename),this.db=null)},E.prototype.handleError=function(f){if(f===0)return null;var w=bt(this.db),O=_o(this.db);throw(O&255)!==(f&255)&&(O=f),f=Error(w),f.code=ne[O],f.errcode=O,f},E.prototype.wc=function(){return Re(this.db)},E.prototype.nc=function(f,w){var O=y(f,w.length);this.eb.has(O)&&(M(this.eb.get(O)),this.eb.delete(O));var Q=Ft(function(U,F,q){F=c(F,q);try{var re=w.apply(null,F)}catch(Me){t(U,Me);return}i(U,re)},"viii");return this.eb.set(O,[Q]),this.handleError(Zr(this.db,f,w.length,1,0,Q,0,0,0)),this},E.prototype.mc=function(f,w){function O(V){return q.has(V)||q.set(V,Q()),q.get(V)}var Q=w.init||function(){return null},U=w.finalize||function(V){return V},F=w.step;if(!F)throw"An aggregate function must have a step function in "+f;var q=new Map;w=y(f,F.length-1),this.eb.has(w)&&(M(this.eb.get(w)),this.eb.delete(w));var re=Ft(function(V,de,Je){var Pe=ri(V,1),Vn=O(Pe);de=c(de,Je),Vn=[Vn].concat(de);try{q.set(Pe,F.apply(null,Vn))}catch(Co){q.delete(Pe),t(V,Co)}},"viii"),Me=Ft(function(V){var de=ri(V,1);try{var Je=U(O(de))}catch(Pe){q.delete(de),t(V,Pe);return}i(V,Je),q.delete(de)},"vi");return this.eb.set(w,[re,Me]),this.handleError(Zr(this.db,f,F.length-1,1,0,0,re,Me,0)),this},E.prototype.Hc=function(f){return this.ob&&(ii(this.db,0,0),En(this.ob),this.ob=void 0),f?(this.ob=Ft(function(w,O,Q,U,F){switch(O){case 18:w="insert";break;case 23:w="update";break;case 9:w="delete";break;default:throw"unknown operationCode in updateHook callback: "+O}if(Q=j(Q),U=j(U),F>Number.MAX_SAFE_INTEGER)throw"rowId too big to fit inside a Number";f(w,Q,U,Number(F))},"viiiij"),ii(this.db,this.ob,0),this):this},a.prototype.bind=a.prototype.bind,a.prototype.step=a.prototype.step,a.prototype.get=a.prototype.get,a.prototype.getColumnNames=a.prototype.Lb,a.prototype.getAsObject=a.prototype.Vb,a.prototype.getSQL=a.prototype.xc,a.prototype.getNormalizedSQL=a.prototype.uc,a.prototype.run=a.prototype.run,a.prototype.reset=a.prototype.reset,a.prototype.freemem=a.prototype.Kb,a.prototype.free=a.prototype.mb,m.prototype.next=m.prototype.next,m.prototype.getRemainingSQL=m.prototype.vc,E.prototype.run=E.prototype.run,E.prototype.exec=E.prototype.exec,E.prototype.each=E.prototype.qc,E.prototype.prepare=E.prototype.Ob,E.prototype.iterateStatements=E.prototype.Ac,E.prototype.export=E.prototype.sc,E.prototype.close=E.prototype.close,E.prototype.handleError=E.prototype.handleError,E.prototype.getRowsModified=E.prototype.wc,E.prototype.create_function=E.prototype.nc,E.prototype.create_aggregate=E.prototype.mc,E.prototype.updateHook=E.prototype.Hc,_.Database=E,_.constants=Object.freeze(p)};var D="./this.program",se=globalThis.document?.currentScript?.src;S&&(se=self.location.href);var L="",be,ht;if(g||S){try{L=new URL(".",se).href}catch{}S&&(ht=t=>{var i=new XMLHttpRequest;return i.open("GET",t,!1),i.responseType="arraybuffer",i.send(null),new Uint8Array(i.response)}),be=async t=>{if(t=await fetch(t,{credentials:"same-origin"}),t.ok)return t.arrayBuffer();throw Error(t.status+" : "+t.url)}}var _e=console.log.bind(console),he=console.error.bind(console),Fe,Ce=!1,Ze;function qe(){if(!W?.buffer?.resizable){var t=wn.buffer;W=new Int8Array(t),Mt=new Int16Array(t),J=new Uint8Array(t),K=new Int32Array(t),B=new Uint32Array(t),Hn=new Float32Array(t),Wn=new Float64Array(t),we=new BigInt64Array(t)}}function Dn(){var t=_.preRun;for(t&&(typeof t=="function"&&(t=[t]),Be.push(...t)),t=Be;t.length>0;)t.shift()(_)}function ft(){var t=_.postRun;for(t&&(typeof t=="function"&&(t=[t]),rn.push(...t)),t=rn;t.length>0;)t.shift()(_)}function et(t){throw _.onAbort?.(t),t=`Aborted(${t})`,he(t),Ce=!0,new WebAssembly.RuntimeError(t+". Build with -sASSERTIONS for more info.")}var mt;async function Ee(t){if(!Fe)try{return await be(t)}catch{}if(t==mt&&Fe)t=new Uint8Array(Fe);else if(ht)t=ht(t);else throw"both async and sync fetching of the wasm failed";return t}async function Y(t,i){try{var c=await Ee(t);return await WebAssembly.instantiate(c,i)}catch(a){he(`failed to asynchronously prepare wasm: ${a}`),et(a)}}async function Se(t){var i=mt;if(!Fe)try{var c=fetch(i,{credentials:"same-origin"});return await WebAssembly.instantiateStreaming(c,t)}catch(a){he(`wasm streaming compile failed: ${a}`),he("falling back to ArrayBuffer instantiation")}return Y(i,t)}class Qe{constructor(i){ze(this,"name","ExitStatus");this.message=`Program terminated with exit(${i})`,this.status=i}}var W,rn=[],Be=[],tt=!0,J,pe=new TextDecoder,De=(t,i,c,a)=>{if(c=i+c,a)return c;for(;t[i]&&!(i>=c);)++i;return i},j=(t,i,c)=>t?pe.decode(J.subarray(t,De(J,t,i,c))):"",nt=(t,i)=>{for(var c=0,a=t.length-1;a>=0;a--){var m=t[a];m==="."?t.splice(a,1):m===".."?(t.splice(a,1),c++):c&&(t.splice(a,1),c--)}if(i)for(;c;c--)t.unshift("..");return t},je=t=>{var i=t.charAt(0)==="/",c=t.slice(-1)==="/";return(t=nt(t.split("/").filter(a=>!!a),!i).join("/"))||i||(t="."),t&&c&&(t+="/"),(i?"/":"")+t},rt=t=>{var i=/^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/.exec(t).slice(1);return t=i[0],i=i[1],!t&&!i?".":(i&&(i=i.slice(0,-1)),t+i)},it=t=>t&&t.match(/([^\/]+|\/)\/*$/)[1],xe=(...t)=>{for(var i="",c=!1,a=t.length-1;a>=-1&&!c;a--){if(c=a>=0?t[a]:"/",typeof c!="string")throw new TypeError("Arguments to path.resolve must be strings");if(!c)return"";i=c+"/"+i,c=c.charAt(0)==="/"}return i=nt(i.split("/").filter(m=>!!m),!c).join("/"),(c?"/":"")+i||"."},le=t=>{for(var i=0,c=0;c<t.length;++c){var a=t.codePointAt(c);a<=127?i++:a<=2047?i+=2:a<=65535?i+=3:(i+=4,c++)}return i},ce=(t,i,c,a)=>{if(!(a>0))return 0;var m=c;a=c+a-1;for(var E=0;E<t.length;++E){var y=t.codePointAt(E);if(y<=127){if(c>=a)break;i[c++]=y}else if(y<=2047){if(c+1>=a)break;i[c++]=192|y>>6,i[c++]=128|y&63}else if(y<=65535){if(c+2>=a)break;i[c++]=224|y>>12,i[c++]=128|y>>6&63,i[c++]=128|y&63}else{if(c+3>=a)break;i[c++]=240|y>>18,i[c++]=128|y>>12&63,i[c++]=128|y>>6&63,i[c++]=128|y&63,E++}}return i[c]=0,c-m},ue=t=>{var i=Array(le(t)+1);return t=ce(t,i,0,i.length),i.length=t,i},st=(t,i)=>{var c=0;return t&&(c|=365),i&&(c|=146),c},x={gb:null,kb(){return x.createNode(null,"/",16895,0)},createNode(t,i,c,a){if((c&61440)===24576||(c&61440)===4096)throw new I(63);return x.gb||(x.gb={dir:{node:{cb:x.Ua.cb,hb:x.Ua.hb,ub:x.Ua.ub,zb:x.Ua.zb,ac:x.Ua.ac,Gb:x.Ua.Gb,Db:x.Ua.Db,Qb:x.Ua.Qb,Fb:x.Ua.Fb},stream:{fb:x.Ta.fb}},file:{node:{cb:x.Ua.cb,hb:x.Ua.hb},stream:{fb:x.Ta.fb,read:x.Ta.read,write:x.Ta.write,Ab:x.Ta.Ab,Bb:x.Ta.Bb}},link:{node:{cb:x.Ua.cb,hb:x.Ua.hb,nb:x.Ua.nb},stream:{}},Tb:{node:{cb:x.Ua.cb,hb:x.Ua.hb},stream:Ys}}),c=k(t,i,c,a),C(c.mode)?(c.Ua=x.gb.dir.node,c.Ta=x.gb.dir.stream,c.Ya={}):(c.mode&61440)===32768?(c.Ua=x.gb.file.node,c.Ta=x.gb.file.stream,c.Za=0,c.Ya=x.rc??(x.rc=new Uint8Array(0))):(c.mode&61440)===40960?(c.Ua=x.gb.link.node,c.Ta=x.gb.link.stream):(c.mode&61440)===8192&&(c.Ua=x.gb.Tb.node,c.Ta=x.gb.Tb.stream),c.jb=c.ab=c.$a=Date.now(),t&&(t.Ya[i]=c,t.jb=t.ab=t.$a=c.jb),c},Ua:{cb(t){var i={};return i.oc=(t.mode&61440)===8192?t.id:1,i.zc=t.id,i.mode=t.mode,i.Cc=1,i.uid=0,i.yc=0,i.wb=t.wb,C(t.mode)?i.size=4096:(t.mode&61440)===32768?i.size=t.Za:(t.mode&61440)===40960?i.size=t.link.length:i.size=0,i.jb=new Date(t.jb),i.ab=new Date(t.ab),i.$a=new Date(t.$a),i.kc=4096,i.lc=Math.ceil(i.size/i.kc),i},hb(t,i){for(var c of["mode","atime","mtime","ctime"])i[c]!=null&&(t[c]=i[c]);i.size!==void 0&&(i=i.size,t.Za!=i&&(c=t.Ya,t.Ya=new Uint8Array(i),t.Ya.set(c.subarray(0,Math.min(i,t.Za))),t.Za=i))},ub(){throw x.Ib||(x.Ib=new I(44),x.Ib.stack="<generic error, no stack>"),x.Ib},zb(t,i,c,a){return x.createNode(t,i,c,a)},ac(t,i,c){try{var a=A(i,c)}catch{}if(a&&C(t.mode))for(var m in a.Ya)throw new I(55);delete t.parent.Ya[t.name],i.Ya[c]=t,t.name=c,i.$a=i.ab=t.parent.$a=t.parent.ab=Date.now()},Gb(t,i){delete t.Ya[i],t.$a=t.ab=Date.now()},Db(t,i){var c=A(t,i),a;for(a in c.Ya)throw new I(55);delete t.Ya[i],t.$a=t.ab=Date.now()},Qb(t){return[".","..",...Object.keys(t.Ya)]},Fb(t,i,c){return t=x.createNode(t,i,41471,0),t.link=c,t},nb(t){if((t.mode&61440)!==40960)throw new I(28);return t.link}},Ta:{read(t,i,c,a,m){return m>=t.node.Za?0:(a=Math.min(t.node.Za-m,a),i.set(t.node.Ya.subarray(m,m+a),c),a)},write(t,i,c,a,m,E){if(i.buffer===W.buffer&&(E=!1),!a)return 0;if(t=t.node,t.ab=t.$a=Date.now(),E)t.Ya=i.subarray(c,c+a),t.Za=a;else if(t.Za||m){E=m+a;var y=t.Ya.length;y>=E||(E=Math.max(E,y*(y<1048576?2:1.125)>>>0),y&&(E=Math.max(E,256)),y=t.Ya.subarray(0,t.Za),t.Ya=new Uint8Array(E),t.Ya.set(y)),t.Ya.set(i.subarray(c,c+a),m),t.Za=Math.max(t.Za,m+a)}else t.Ya=i.slice(c,c+a),t.Za=a;return a},fb(t,i,c){if(c===1?i+=t.position:c===2&&(t.node.mode&61440)===32768&&(i+=t.node.Za),i<0)throw new I(28);return i},Ab(t,i,c,a,m){if((t.node.mode&61440)!==32768)throw new I(43);if(t=t.node.Ya,m&2||t.buffer!==W.buffer){m=!0,a=Math.ceil(i/65536)*65536;var E=Xr(65536,a);if(E&&J.fill(0,E,E+a),a=E,!a)throw new I(48);t&&((c>0||c+i<t.length)&&(t=t.subarray?t.subarray(c,c+i):t.slice(c,c+i)),W.set(t,a))}else m=!1,a=t.byteOffset;return{Fc:a,bc:m}},Bb(t,i,c,a){return x.Ta.write(t,i,0,a,c,!1),0}}},Et=[],pt=t=>{var i=De(t,0);return pe.decode(t.buffer?t.subarray(0,i):new Uint8Array(t.slice(0,i)))},Ct=[];function sn(t,i){Ct[t]={input:[],output:[],sb:i},Pn(t,xn)}var xn={open(t){var i=Ct[t.node.wb];if(!i)throw new I(43);t.bb=i,t.seekable=!1},close(t){t.bb.sb.tb(t.bb)},tb(t){t.bb.sb.tb(t.bb)},read(t,i,c,a){if(!t.bb||!t.bb.sb.Yb)throw new I(60);for(var m=0,E=0;E<a;E++){try{var y=t.bb.sb.Yb(t.bb)}catch{throw new I(29)}if(y===void 0&&!m)throw new I(6);if(y==null||(m++,i[c+E]=y,y===10))break}return m&&(t.node.jb=Date.now()),m},write(t,i,c,a){if(!t.bb||!t.bb.sb.Pb)throw new I(60);try{for(var m=0;m<a;m++)t.bb.sb.Pb(t.bb,i[c+m])}catch{throw new I(29)}return a&&(t.node.ab=t.node.$a=Date.now()),m}},Qt={Yb(){e:{if(!Et.length){var t=null;if(globalThis.window?.prompt&&(t=window.prompt("Input: "),t!==null&&(t+=`
`)),!t){t=null;break e}Et=ue(t)}t=Et.shift()}return t},Pb(t,i){i===null||i===10?(_e(pt(t.output)),t.output=[]):i!=0&&t.output.push(i)},tb(t){t.output?.length>0&&(_e(pt(t.output)),t.output=[])},Oc(){return{Kc:25856,Mc:5,Jc:191,Lc:35387,Ic:[3,28,127,21,4,0,1,0,17,19,26,0,18,15,23,22,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}},Pc(){return 0},Qc(){return[24,80]}},Dt={Pb(t,i){i===null||i===10?(he(pt(t.output)),t.output=[]):i!=0&&t.output.push(i)},tb(t){t.output?.length>0&&(he(pt(t.output)),t.output=[])}},Un=()=>t=>(crypto.getRandomValues(t),0),Ie=t=>(Ie=Un())(t),wt=null,Ge={},He=[],Mn=1,Le=[],on=!1,We=!0,an={},I=class{constructor(t){ze(this,"name","ErrnoError");this.Wa=t}},r=class{constructor(){ze(this,"shared",{});ze(this,"node",null)}get flags(){return this.shared.flags}set flags(t){this.shared.flags=t}get position(){return this.shared.position}set position(t){this.shared.position=t}},u=class{constructor(t,i,c,a){ze(this,"Ua",{});ze(this,"Ta",{});ze(this,"qb",null);t||(t=this),this.parent=t,this.kb=t.kb,this.id=Mn++,this.name=i,this.mode=c,this.wb=a,this.jb=this.ab=this.$a=Date.now()}get read(){return(this.mode&365)===365}set read(t){t?this.mode|=365:this.mode&=-366}get write(){return(this.mode&146)===146}set write(t){t?this.mode|=146:this.mode&=-147}Ec(){}};function l(t,i={}){if(!t)throw new I(44);i.Jb??(i.Jb=!0),t.charAt(0)==="/"||(t="//"+t);var c=0;e:for(;c<40;c++){t=t.split("/").filter(M=>!!M);for(var a=wt,m="/",E=0;E<t.length;E++){var y=E===t.length-1;if(y&&i.parent)break;if(t[E]!==".")if(t[E]==="..")if(m=rt(m),a===a.parent){t=m+"/"+t.slice(E+1).join("/"),c--;continue e}else a=a.parent;else{m=je(m+"/"+t[E]);try{a=A(a,t[E])}catch(M){if(M?.Wa===44&&y&&i.Dc)return{path:m};throw M}if(!a.qb||y&&!i.Jb||(a=a.qb.root),(a.mode&61440)===40960&&(!y||i.pb)){if(!a.Ua.nb)throw new I(52);a=a.Ua.nb(a),a.charAt(0)==="/"||(a=rt(m)+"/"+a),t=a+"/"+t.slice(E+1).join("/");continue e}}}return{path:m,node:a}}throw new I(32)}function h(t){for(var i;;){if(t===t.parent)return t=t.kb.$b,i?t[t.length-1]!=="/"?`${t}/${i}`:t+i:t;i=i?`${t.name}/${i}`:t.name,t=t.parent}}function T(t,i){for(var c=0,a=0;a<i.length;a++)c=(c<<5)-c+i.charCodeAt(a)|0;return(t+c>>>0)%Le.length}function b(t){var i=T(t.parent.id,t.name);if(Le[i]===t)Le[i]=t.rb;else for(i=Le[i];i;){if(i.rb===t){i.rb=t.rb;break}i=i.rb}}function A(t,i){var c=C(t.mode)?(c=z(t,"x"))?c:t.Ua.ub?0:2:54;if(c)throw new I(c);for(c=Le[T(t.id,i)];c;c=c.rb){var a=c.name;if(c.parent.id===t.id&&a===i)return c}return t.Ua.ub(t,i)}function k(t,i,c,a){return t=new u(t,i,c,a),i=T(t.parent.id,t.name),t.rb=Le[i],Le[i]=t}function C(t){return(t&61440)===16384}function z(t,i){return We?0:i.includes("r")&&!(t.mode&292)||i.includes("w")&&!(t.mode&146)||i.includes("x")&&!(t.mode&73)?2:0}function Ye(t,i){if(!C(t.mode))return 54;try{return A(t,i),20}catch{}return z(t,"wx")}function xt(t,i,c){try{var a=A(t,i)}catch(m){return m.Wa}if(t=z(t,"wx"))return t;if(c){if(!C(a.mode))return 54;if(a===a.parent||h(a)==="/")return 10}else if(C(a.mode))return 31;return 0}function X(t){if(!t)throw new I(63);return t}function Z(t){if(t=He[t],!t)throw new I(8);return t}function ot(t,i=-1){if(t=Object.assign(new r,t),i==-1)e:{for(i=0;i<=4096;i++)if(!He[i])break e;throw new I(33)}return t.lb=i,He[i]=t}function fe(t,i=-1){return t=ot(t,i),t.Ta?.Nc?.(t),t}function ln(t,i,c){var a=t?.Ta.hb;t=a?t:i,a??(a=i.Ua.hb),X(a);try{a(t,c)}catch(m){throw m instanceof RangeError?new I(22):m}}var Ys={open(t){t.Ta=Ge[t.node.wb].Ta,t.Ta.open?.(t)},fb(){throw new I(70)}};function Pn(t,i){Ge[t]={Ta:i}}function Ur(t,i){var c=i==="/";if(c&&wt)throw new I(10);if(!c&&i){var a=l(i,{Jb:!1});if(i=a.path,a=a.node,a.qb)throw new I(10);if(!C(a.mode))throw new I(54)}i={type:t,Rc:{},$b:i,Bc:[]},t=t.kb(i),t.kb=i,i.root=t,c?wt=t:a&&(a.qb=i,a.kb&&a.kb.Bc.push(i))}function cn(t,i,c){var a=l(t,{parent:!0}).node;if(t=it(t),!t)throw new I(28);if(t==="."||t==="..")throw new I(20);var m=Ye(a,t);if(m)throw new I(m);if(!a.Ua.zb)throw new I(63);return a.Ua.zb(a,t,i,c)}function Xs(t,i=438){return cn(t,i&4095|32768,0)}function ye(t,i=511){return cn(t,i&1023|16384,0)}function un(t,i,c){typeof c>"u"&&(c=i,i=438),cn(t,i|8192,c)}function $n(t,i){if(!xe(t))throw new I(44);var c=l(i,{parent:!0}).node;if(!c)throw new I(44);i=it(i);var a=Ye(c,i);if(a)throw new I(a);if(!c.Ua.Fb)throw new I(63);c.Ua.Fb(c,i,t)}function Mr(t){var i=l(t,{parent:!0}).node;t=it(t);var c=A(i,t),a=xt(i,t,!0);if(a)throw new I(a);if(!i.Ua.Db)throw new I(63);if(c.qb)throw new I(10);i.Ua.Db(i,t),b(c)}function Fn(t){var i=l(t,{parent:!0}).node;if(!i)throw new I(44);t=it(t);var c=A(i,t),a=xt(i,t,!1);if(a)throw new I(a);if(!i.Ua.Gb)throw new I(63);if(c.qb)throw new I(10);i.Ua.Gb(i,t),b(c)}function dn(t,i=!1){return t=l(t,{pb:!i}).node,X(t.Ua.cb)(t)}function Pr(t,i,c){ln(t,i,{mode:c&4095|i.mode&-4096,$a:Date.now(),Ub:!1})}function _n(t,i){t=typeof t=="string"?l(t,{pb:!0}).node:t,Pr(null,t,i)}function $r(t,i,c){if(C(i.mode))throw new I(31);if((i.mode&61440)!==32768)throw new I(28);var a=z(i,"w");if(a)throw new I(a);ln(t,i,{size:c,timestamp:Date.now()})}function Ks(t,i,c,a=!1){t=l(t,{pb:!a}),ln(null,t.node,{jb:i,ab:c,Ub:a})}function Ut(t,i,c=438){if(t==="")throw new I(44);if(typeof i=="string"){var a={r:0,"r+":2,w:577,"w+":578,a:1089,"a+":1090}[i];if(typeof a>"u")throw Error(`Unknown file open mode: ${i}`);i=a}if(c=i&64?c&4095|32768:0,typeof t=="object")a=t;else{var m=t.endsWith("/");t=l(t,{pb:!(i&131072),Dc:!0}),a=t.node,t=t.path}var E=!1;if(i&64)if(a){if(i&128)throw new I(20)}else{if(m)throw new I(31);a=cn(t,c|511,0),E=!0}if(!a)throw new I(44);if((a.mode&61440)===8192&&(i&=-513),i&65536&&!C(a.mode))throw new I(54);if(!E&&(a?(a.mode&61440)===40960?m=32:(m=["r","w","rw"][i&3],i&512&&(m+="w"),m=C(a.mode)&&(m!=="r"||i&576)?31:z(a,m)):m=44,m))throw new I(m);return i&512&&!E&&(m=a,m=typeof m=="string"?l(m,{pb:!0}).node:m,$r(null,m,0)),i&=-131713,m=ot({node:a,path:h(a),flags:i,seekable:!0,position:0,Ta:a.Ta,Gc:[],error:!1}),m.Ta.open&&m.Ta.open(m),E&&_n(a,c&511),!_.logReadFiles||i&1||t in an||(an[t]=1,he(`read file: ${t}`)),m}function Fr(t){if(t.lb===null)throw new I(8);t.Mb&&(t.Mb=null),t.node?.Ec();try{t.Ta.close&&t.Ta.close(t)}catch(i){throw i}finally{He[t.lb]=null}t.lb=null}function qr(t,i,c){if(t.lb===null)throw new I(8);if(!t.seekable||!t.Ta.fb)throw new I(70);if(c!=0&&c!=1&&c!=2)throw new I(28);t.position=t.Ta.fb(t,i,c),t.Gc=[]}function qn(t,i,c,a,m){if(a<0||m<0)throw new I(28);if(t.lb===null)throw new I(8);if((t.flags&2097155)===0)throw new I(8);if(C(t.node.mode))throw new I(31);if(!t.Ta.write)throw new I(28);t.seekable&&t.flags&1024&&qr(t,0,2);var E=typeof m<"u";if(!E)m=t.position;else if(!t.seekable)throw new I(70);return i=t.Ta.write(t,i,c,a,m,void 0),E||(t.position+=i),i}function Vs(){var t,i,c;on=!0,t??(t=_.stdin),i??(i=_.stdout),c??(c=_.stderr),t?Xe("stdin",t):$n("/dev/tty","/dev/stdin"),i?Xe("stdout",null,i):$n("/dev/tty","/dev/stdout"),c?Xe("stderr",null,c):$n("/dev/tty1","/dev/stderr"),Ut("/dev/stdin",0),Ut("/dev/stdout",1),Ut("/dev/stderr",1)}function Br(t,i){var c="/",a=t;c&&(c=typeof c=="string"?c:h(c),a=t?je(c+"/"+t):c),t=st(!0,!0),a=Xs(a,t),i&&(typeof i=="string"&&(i=ue(i)),i.subarray||(i=new Uint8Array(i)),_n(a,t|146),c=Ut(a,577),qn(c,i,0,i.length,0),Fr(c),_n(a,t))}function Xe(t,i,c){t=je("/dev/"+t);var a=st(!!i,!!c);Xe.Zb??(Xe.Zb=64);var m=Xe.Zb++<<8|0;Pn(m,{open(E){E.seekable=!1},close(){c?.buffer?.length&&c(10)},read(E,y,M,$){for(var v=0,R=0;R<$;R++){try{var ne=i()}catch{throw new I(29)}if(ne===void 0&&!v)throw new I(6);if(ne==null)break;v++,y[M+R]=ne}return v&&(E.node.jb=Date.now()),v},write(E,y,M,$){for(var v=0;v<$;v++)try{c(y[M+v])}catch{throw new I(29)}return $&&(E.node.ab=E.node.$a=Date.now()),v}}),un(t,a,m)}var G={},K,we,B;function at(t,i,c=!1){if(i.charAt(0)==="/")return i;if(t=t===-100?"/":Z(t).path,i.length==0){if(!c)throw new I(44);return t}return t+"/"+i}function hn(t,i){B[t>>2]=i.oc,B[t+4>>2]=i.mode,B[t+8>>2]=i.Cc,B[t+12>>2]=i.uid,B[t+16>>2]=i.yc,B[t+20>>2]=i.wb,we[t+24>>3]=BigInt(i.size),K[t+32>>2]=4096,K[t+36>>2]=i.lc;var c=i.jb.getTime(),a=i.ab.getTime(),m=i.$a.getTime();return we[t+40>>3]=BigInt(Math.floor(c/1e3)),B[t+48>>2]=c%1e3*1e3*1e3,we[t+56>>3]=BigInt(Math.floor(a/1e3)),B[t+64>>2]=a%1e3*1e3*1e3,we[t+72>>3]=BigInt(Math.floor(m/1e3)),B[t+80>>2]=m%1e3*1e3*1e3,we[t+88>>3]=BigInt(i.zc),0}var fn=void 0,Mt,mn=()=>{var t=K[+fn>>2];return fn+=4,t},Bn=0,Js=[0,31,60,91,121,152,182,213,244,274,305,335],zs=[0,31,59,90,120,151,181,212,243,273,304,334],jr=t=>{if(!(t instanceof Qe||t=="unwind"))throw t},Gr=t=>{throw Ze=t,tt||Bn>0||(_.onExit?.(t),Ce=!0),new Qe(t)},Pt={},jn={},Hr=()=>{if(!Gn){var t={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:(globalThis.navigator?.language??"C").replace("-","_")+".UTF-8",_:D},i;for(i in jn)jn[i]===void 0?delete t[i]:t[i]=jn[i];var c=[];for(i in t)c.push(`${i}=${t[i]}`);Gn=c}return Gn},Gn,Hn,Wn;function $t(t){var i="i32";switch(i.endsWith("*")&&(i="*"),i){case"i1":W[t]=0;break;case"i8":W[t]=0;break;case"i16":Mt[t>>1]=0;break;case"i32":K[t>>2]=0;break;case"i64":we[t>>3]=BigInt(0);break;case"float":Hn[t>>2]=0;break;case"double":Wn[t>>3]=0;break;case"*":B[t>>2]=0;break;default:et(`invalid type for setValue: ${i}`)}}function Ue(t,i="i8"){switch(i.endsWith("*")&&(i="*"),i){case"i1":return W[t];case"i8":return W[t];case"i16":return Mt[t>>1];case"i32":return K[t>>2];case"i64":return we[t>>3];case"float":return Hn[t>>2];case"double":return Wn[t>>3];case"*":return B[t>>2];default:et(`invalid type for getValue: ${i}`)}}var Zs=(t,i,c,a)=>{var m={string:v=>{var R=0;if(v!=null&&v!==0){R=le(v)+1;var ne=ut(R);ce(v,J,ne,R),R=ne}return R},array:v=>{var R=ut(v.length);return W.set(v,R),R}};t=_["_"+t];var E=[],y=0;if(a)for(var M=0;M<a.length;M++){var $=m[c[M]];$?(y||(y=Bt()),E[M]=$(a[M])):E[M]=a[M]}return c=t(...E),c=(function(v){return y&&qt(y),i==="string"?j(v):i==="boolean"?!!v:v})(c)},Tt=t=>{var i=le(t)+1,c=pn(i);return c&&ce(t,J,c,i),c},Yn=[],lt,En=t=>{lt.delete(Ke.get(t)),Ke.set(t,null),Yn.push(t)},Wr=t=>{var i=t.length;return[i%128|128,i>>7,...t]},eo={i:127,p:127,j:126,f:125,d:124,e:111},Yr=t=>Wr(Array.from(t,i=>eo[i])),Ft=(t,i)=>{if(!lt){lt=new WeakMap;var c=Ke.length;if(lt)for(var a=0;a<0+c;a++){var m=Ke.get(a);m&&lt.set(m,a)}}if(c=lt.get(t)||0)return c;c=Yn.length?Yn.pop():Ke.grow(1);try{Ke.set(c,t)}catch(E){if(!(E instanceof TypeError))throw E;i=Uint8Array.of(0,97,115,109,1,0,0,0,1,...Wr([1,96,...Yr(i.slice(1)),...Yr(i[0]==="v"?"":i[0])]),2,7,1,1,101,1,102,0,0,7,5,1,1,102,0,0),i=new WebAssembly.Module(i),i=new WebAssembly.Instance(i,{e:{f:t}}).exports.f,Ke.set(c,i)}return lt.set(t,c),c};Le.length=4096,Ur(x,"/"),ye("/tmp"),ye("/home"),ye("/home/web_user"),(function(){ye("/dev"),Pn(259,{read:()=>0,write:(a,m,E,y)=>y,fb:()=>0}),un("/dev/null",259),sn(1280,Qt),sn(1536,Dt),un("/dev/tty",1280),un("/dev/tty1",1536);var t=new Uint8Array(1024),i=0,c=()=>(i||(Ie(t),i=t.byteLength),t[--i]);Xe("random",c),Xe("urandom",c),ye("/dev/shm"),ye("/dev/shm/tmp")})(),(function(){ye("/proc");var t=ye("/proc/self");ye("/proc/self/fd"),Ur({kb(){var i=k(t,"fd",16895,73);return i.Ta={fb:x.Ta.fb},i.Ua={ub(c,a){c=+a;var m=Z(c);return c={parent:null,kb:{$b:"fake"},Ua:{nb:()=>m.path},id:c+1},c.parent=c},Qb(){return Array.from(He.entries()).filter(([,c])=>c).map(([c])=>c.toString())}},i}},"/proc/self/fd")})(),_.noExitRuntime&&(tt=_.noExitRuntime),_.print&&(_e=_.print),_.printErr&&(he=_.printErr),_.wasmBinary&&(Fe=_.wasmBinary),_.thisProgram&&(D=_.thisProgram);var gt=_.preInit;if(gt)for(typeof gt=="function"&&(_.preInit=gt=[gt]);gt.length>0;)gt.shift()();_.stackSave=()=>Bt(),_.stackRestore=t=>qt(t),_.stackAlloc=t=>ut(t),_.cwrap=(t,i,c,a)=>{var m=!c||c.every(E=>E==="number"||E==="boolean");return i!=="string"&&m&&!a?_["_"+t]:(...E)=>Zs(t,i,c,E)},_.addFunction=Ft,_.removeFunction=En,_.UTF8ToString=j,_.lengthBytesUTF8=le,_.stringToNewUTF8=Tt,_.writeArrayToMemory=(t,i)=>{W.set(t,i)};var pn,ct,Xr,Kr,qt,ut,Bt,wn,Ke,to={a:(t,i,c,a)=>et(`Assertion failed: ${j(t)}, at: `+[i?j(i):"unknown filename",c,a?j(a):"unknown function"]),i:function(t,i){try{return t=j(t),_n(t,i),0}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return-c.Wa}},D:function(t,i,c){try{if(i=j(i),i=at(t,i),c&-8)return-28;var a=l(i,{pb:!0}).node;return a?(t="",c&4&&(t+="r"),c&2&&(t+="w"),c&1&&(t+="x"),t&&z(a,t)?-2:0):-44}catch(m){if(typeof G>"u"||m.name!=="ErrnoError")throw m;return-m.Wa}},j:function(t,i){try{var c=Z(t);return Pr(c,c.node,i),0}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return-a.Wa}},h:function(t){try{var i=Z(t);return ln(i,i.node,{timestamp:Date.now(),Ub:!1}),0}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return-c.Wa}},b:function(t,i,c){fn=c;try{var a=Z(t);switch(i){case 0:var m=mn();if(m<0)break;for(;He[m];)m++;return fe(a,m).lb;case 1:case 2:return 0;case 3:return a.flags;case 4:return m=mn(),a.flags=a.flags&-289793|m&289792,0;case 12:return m=mn(),Mt[m+0>>1]=2,0;case 13:case 14:return 0}return-28}catch(E){if(typeof G>"u"||E.name!=="ErrnoError")throw E;return-E.Wa}},g:function(t,i){try{var c=Z(t),a=c.node,m=c.Ta.cb;t=m?c:a,m??(m=a.Ua.cb),X(m);var E=m(t);return hn(i,E)}catch(y){if(typeof G>"u"||y.name!=="ErrnoError")throw y;return-y.Wa}},J:function(t,i){i=i<-9007199254740992||i>9007199254740992?NaN:Number(i);try{if(isNaN(i))return-22;var c=Z(t);if(i<0||(c.flags&2097155)===0)throw new I(28);return $r(c,c.node,i),0}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return-a.Wa}},I:function(t,i){try{if(!i)return-28;var c=le("/")+1;return i<c?-68:(ce("/",J,t,i),c)}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return-a.Wa}},F:()=>0,M:function(t,i){try{return t=j(t),hn(i,dn(t,!0))}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return-c.Wa}},C:function(t,i,c){try{return i=j(i),i=at(t,i),ye(i,c&-19),0}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return-a.Wa}},L:function(t,i,c,a){try{i=j(i);var m=a&256;return i=at(t,i,a&4096),hn(c,m?dn(i,!0):dn(i))}catch(E){if(typeof G>"u"||E.name!=="ErrnoError")throw E;return-E.Wa}},x:function(t,i,c,a){fn=a;try{i=j(i),i=at(t,i);var m=a?mn():0;return c&64&&(m&=-19),Ut(i,c,m).lb}catch(E){if(typeof G>"u"||E.name!=="ErrnoError")throw E;return-E.Wa}},s:function(t,i,c,a){try{if(i=j(i),i=at(t,i),a<=0)return-28;var m=l(i).node;if(!m)throw new I(44);if(!m.Ua.nb)throw new I(28);var E=m.Ua.nb(m),y=Math.min(a,le(E)),M=W[c+y];return ce(E,J,c,a+1),W[c+y]=M,y}catch($){if(typeof G>"u"||$.name!=="ErrnoError")throw $;return-$.Wa}},r:function(t){try{return t=j(t),Mr(t),0}catch(i){if(typeof G>"u"||i.name!=="ErrnoError")throw i;return-i.Wa}},N:function(t,i){try{return t=j(t),hn(i,dn(t))}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return-c.Wa}},o:function(t,i,c){try{if(i=j(i),i=at(t,i),c)if(c===512)Mr(i);else return-28;else Fn(i);return 0}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return-a.Wa}},n:function(t,i,c,a){try{a&=256,i=j(i),i=at(t,i,!0);var m=Date.now();if(c){let $=function(v){var R=K[v+8>>2];return R==1073741823?m:R==1073741822?null:(B[v>>2]+K[v+4>>2]*4294967296)*1e3+Math.floor(R/1e6)};var M=$,E=$(c),y=$(c+16)}else y=E=m;return(y??E)!==null&&Ks(i,E,y,a),0}catch($){if(typeof G>"u"||$.name!=="ErrnoError")throw $;return-$.Wa}},w:()=>et(""),v:()=>{tt=!1,Bn=0},A:function(t,i){if(t=t<-9007199254740992||t>9007199254740992?NaN:Number(t),t=new Date(t*1e3),isNaN(t.getTime()))return 1;K[i>>2]=t.getSeconds(),K[i+4>>2]=t.getMinutes(),K[i+8>>2]=t.getHours(),K[i+12>>2]=t.getDate(),K[i+16>>2]=t.getMonth(),K[i+20>>2]=t.getFullYear()-1900,K[i+24>>2]=t.getDay();var c=t.getFullYear();K[i+28>>2]=(c%4!==0||c%100===0&&c%400!==0?zs:Js)[t.getMonth()]+t.getDate()-1|0,K[i+36>>2]=-(t.getTimezoneOffset()*60),c=new Date(t.getFullYear(),6,1).getTimezoneOffset();var a=new Date(t.getFullYear(),0,1).getTimezoneOffset();return K[i+32>>2]=(c!=a&&t.getTimezoneOffset()==Math.min(a,c))|0,0},y:function(t,i,c,a,m,E,y){m=m<-9007199254740992||m>9007199254740992?NaN:Number(m);try{var M=Z(a);if(i&2&&!(c&2)&&(M.flags&2097155)!==2)throw new I(2);if((M.flags&2097155)===1)throw new I(2);if(!M.Ta.Ab)throw new I(43);if(!t)throw new I(28);var $=M.Ta.Ab(M,t,m,i,c),v=$.Fc;return K[E>>2]=$.bc,B[y>>2]=v,0}catch(R){if(typeof G>"u"||R.name!=="ErrnoError")throw R;return-R.Wa}},z:function(t,i,c,a,m,E){E=E<-9007199254740992||E>9007199254740992?NaN:Number(E);try{var y=Z(m);if(c&2){if((y.node.mode&61440)!==32768)throw new I(43);a&2||y.Ta.Bb&&y.Ta.Bb(y,J.subarray(t,t+i),E,i,a)}}catch(M){if(typeof G>"u"||M.name!=="ErrnoError")throw M;return-M.Wa}},k:(t,i)=>{if(Pt[t]&&(clearTimeout(Pt[t].id),delete Pt[t]),!i)return 0;var c=setTimeout(()=>{delete Pt[t];var a=[t,performance.now()],m=Kr;if(!Ce)try{m(...a)}catch(E){jr(E)}finally{if(!(tt||Bn>0))try{Ze=a=Ze,Gr(a)}catch(E){jr(E)}}},i);return Pt[t]={id:c,Sc:i},0},B:(t,i,c,a)=>{var m=new Date().getFullYear(),E=new Date(m,0,1).getTimezoneOffset();m=new Date(m,6,1).getTimezoneOffset(),B[t>>2]=Math.max(E,m)*60,K[i>>2]=+(E!=m),i=y=>{var M=Math.abs(y);return`UTC${y>=0?"-":"+"}${String(Math.floor(M/60)).padStart(2,"0")}${String(M%60).padStart(2,"0")}`},t=i(E),i=i(m),m<E?(ce(t,J,c,17),ce(i,J,a,17)):(ce(t,J,a,17),ce(i,J,c,17))},d:()=>Date.now(),p:()=>2147483648,c:()=>performance.now(),l:t=>{var i=J.length;if(t>>>=0,t>2147483648)return!1;for(var c=1;c<=4;c*=2){var a=i*(1+.2/c);a=Math.min(a,t+100663296);e:{a=(Math.min(2147483648,Math.ceil(Math.max(t,a)/65536)*65536)-wn.buffer.byteLength+65535)/65536|0;try{wn.grow(a),qe();var m=1;break e}catch{}m=void 0}if(m)return!0}return!1},G:(t,i)=>{var c=0,a=0,m;for(m of Hr()){var E=i+c;B[t+a>>2]=E,c+=ce(m,J,E,1/0)+1,a+=4}return 0},H:(t,i)=>{var c=Hr();B[t>>2]=c.length,t=0;for(var a of c)t+=le(a)+1;return B[i>>2]=t,0},e:function(t){try{var i=Z(t);return Fr(i),0}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return c.Wa}},m:function(t,i){try{var c=Z(t);return W[i]=c.bb?2:C(c.mode)?3:(c.mode&61440)===40960?7:4,Mt[i+2>>1]=0,we[i+8>>3]=BigInt(0),we[i+16>>3]=BigInt(0),0}catch(a){if(typeof G>"u"||a.name!=="ErrnoError")throw a;return a.Wa}},t:function(t,i,c,a){try{e:{var m=Z(t);t=i;for(var E,y=i=0;y<c;y++){var M=B[t>>2],$=B[t+4>>2];t+=8;try{var v=m,R=M,ne=$,Ve=E,jt=W;if(ne<0||Ve<0)throw new I(28);if(v.lb===null)throw new I(8);if((v.flags&2097155)===1)throw new I(8);if(C(v.node.mode))throw new I(31);if(!v.Ta.read)throw new I(28);var Tn=typeof Ve<"u";if(!Tn)Ve=v.position;else if(!v.seekable)throw new I(70);var Gt=v.Ta.read(v,jt,R,ne,Ve);Tn||(v.position+=Gt);var dt=Gt}catch(Re){if(i>0&&Re instanceof I&&(Re.Wa==6||Re.Wa==6))break;throw Re}if(dt<0){var gn=-1;break e}if(i+=dt,dt<$)break;typeof E<"u"&&(E+=dt)}gn=i}return B[a>>2]=gn,0}catch(Re){if(typeof G>"u"||Re.name!=="ErrnoError")throw Re;return Re.Wa}},E:function(t,i,c,a){i=i<-9007199254740992||i>9007199254740992?NaN:Number(i);try{if(isNaN(i))return 22;var m=Z(t);return qr(m,i,c),we[a>>3]=BigInt(m.position),m.Mb&&!i&&c===0&&(m.Mb=null),0}catch(E){if(typeof G>"u"||E.name!=="ErrnoError")throw E;return E.Wa}},K:function(t){try{var i=Z(t);return i.Ta?.tb?.(i)}catch(c){if(typeof G>"u"||c.name!=="ErrnoError")throw c;return c.Wa}},q:function(t,i,c,a){try{var m=Z(t);if(t=i,c==1)var E=qn(m,W,B[t>>2],B[t+4>>2]);else{for(var y=i=0,M=t;y<c;y++,M+=8)i+=B[M+4>>2];var $=new Uint8Array(i);for(y=M=0;y<c;y++,t+=8){var v=B[t>>2],R=B[t+4>>2];$.set(J.subarray(v,v+R),M),M+=R}E=qn(m,$,0,i)}return B[a>>2]=E,0}catch(ne){if(typeof G>"u"||ne.name!=="ErrnoError")throw ne;return ne.Wa}},u:Gr,f:function(t){console.warn("sql.js: legacy function "+j(t)+"() is deprecated and will be disabled by default in the next major version. Initialize with useOldExtensionFunctions: false to use native SQLite functions. See https://github.com/sql-js/sql.js/pull/647")}};async function no(){Dn();var t=_.setStatus;t&&(t("Running..."),await new Promise(i=>setTimeout(i,1)),setTimeout(t,1,"")),Ce||(_.noFSInit||on||Vs(),Xn.P(),We=!1,_.onRuntimeInitialized?.(),ft())}var Xn;return(async function(){function t(a){return a=Xn=a.exports,_._sqlite3_memory_used=a.R,_._sqlite3_free=a.S,_._sqlite3_value_text=a.T,_._sqlite3_prepare_v2=a.U,_._sqlite3_step=a.V,_._sqlite3_reset=a.W,_._sqlite3_exec=a.X,_._sqlite3_finalize=a.Y,_._sqlite3_column_name=a.Z,_._sqlite3_column_text=a._,_._sqlite3_column_type=a.$,_._sqlite3_errmsg=a.aa,_._sqlite3_backup_init=a.ba,_._sqlite3_backup_step=a.ca,_._sqlite3_backup_finish=a.da,_._sqlite3_clear_bindings=a.ea,_._sqlite3_value_blob=a.fa,_._sqlite3_value_bytes=a.ga,_._sqlite3_value_double=a.ha,_._sqlite3_value_int=a.ia,_._sqlite3_value_type=a.ja,_._sqlite3_result_blob=a.ka,_._sqlite3_result_double=a.la,_._sqlite3_result_error=a.ma,_._sqlite3_result_int=a.na,_._sqlite3_result_int64=a.oa,_._sqlite3_result_null=a.pa,_._sqlite3_result_text=a.qa,_._sqlite3_aggregate_context=a.ra,_._sqlite3_column_count=a.sa,_._sqlite3_data_count=a.ta,_._sqlite3_column_blob=a.ua,_._sqlite3_column_bytes=a.va,_._sqlite3_column_double=a.wa,_._sqlite3_bind_blob=a.xa,_._sqlite3_bind_double=a.ya,_._sqlite3_bind_int=a.za,_._sqlite3_bind_int64=a.Aa,_._sqlite3_bind_text=a.Ba,_._sqlite3_bind_parameter_index=a.Ca,_._sqlite3_sql=a.Da,_._sqlite3_normalized_sql=a.Ea,_._sqlite3_changes=a.Fa,_._sqlite3_close_v2=a.Ga,_._sqlite3_create_function_v2=a.Ha,_._sqlite3_update_hook=a.Ia,_._sqlite3_extended_errcode=a.Ja,_._sqlite3_open=a.Ka,pn=_._malloc=a.La,ct=_._free=a.Ma,_._RegisterExtensionFunctions=a.Na,Xr=a.Oa,Kr=a.Pa,qt=a.Qa,ut=a.Ra,Bt=a.Sa,wn=a.O,Ke=a.Q,qe(),Xn}var i={a:to},c=_.instantiateWasm;return c?new Promise(a=>{c(i,m=>a(t(m)))}):(mt??(mt=_.locateFile?_.locateFile("sql-wasm-browser.wasm",L):L+"sql-wasm-browser.wasm"),(function(a){return t(a.instance)})(await Se(i)))})().then(()=>no()),o}),bn)};typeof In=="object"&&typeof Ht=="object"?(Ht.exports=Sn,Ht.exports.default=Sn):typeof define=="function"&&define.amd?define([],function(){return Sn}):typeof In=="object"&&(In.Module=Sn)});var ui=H((Wl,ci)=>{var{SqlStore:xo}=ai(),Uo=li(),Mo="deadorbit",zn="kv";function Po(){return new Promise((e,n)=>{let s=indexedDB.open(Mo,1);s.onupgradeneeded=()=>s.result.createObjectStore(zn),s.onsuccess=()=>e(s.result),s.onerror=()=>n(s.error||new Error("This browser blocked app storage."))})}function Ln(e,n,s){return new Promise((o,d)=>{let _=e.transaction(zn,n),g=s(_.objectStore(zn));_.oncomplete=()=>o(g&&g.result),_.onerror=_.onabort=()=>d(_.error||new Error("Storage write failed."))})}var Zn=class extends xo{constructor(){super(),this.encrypted=!0,this.writing=Promise.resolve()}async open(){this.idb=await Po();let n=await Uo({locateFile:()=>"sql-wasm-browser.wasm"});this.key=await Ln(this.idb,"readonly",d=>d.get("key")),this.key||(this.key=await crypto.subtle.generateKey({name:"AES-GCM",length:256},!1,["encrypt","decrypt"]),await Ln(this.idb,"readwrite",d=>d.put(this.key,"key")));let s=await Ln(this.idb,"readonly",d=>d.get("db")),o=null;if(s){let d=new Uint8Array(s);o=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:d.slice(0,12)},this.key,d.slice(12)))}return this.init(o?new n.Database(o):new n.Database),navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{}),await this.saveNow(),this}persist(n){let s=n.slice();return this.writing=this.writing.then(async()=>{let o=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:o},this.key,s)),_=new Uint8Array(12+d.length);_.set(o),_.set(d,12),await Ln(this.idb,"readwrite",g=>g.put(_.buffer,"db"))}).catch(o=>console.error("Dead Orbit: save failed",o)),this.writing}};ci.exports={WebDatabase:Zn}});var Ne=H((Yl,di)=>{di.exports={randomUUID:()=>globalThis.crypto.randomUUID()}});var sr=H((Xl,wi)=>{var $o=Ne(),tr=["Recruit","Squad Leader","Captain","Commander","General","Administrator"],Rn=["General","Administrator"],yn={Recruit:0,"Squad Leader":1,Captain:2,Commander:3,General:4,Administrator:4},_t={rsvp:"RSVP to missions",chat:"Send messages in Comms",requests:"Post and claim crew requests",commit:"Commit supplies (+ / \u2212)",supplies:"Add, edit and remove supplies",missions:"Create missions (and edit or scrub your own)",invite:"Share the crew invite code",moderate:"Delete other people's messages",sync:"Change LAN and internet link settings"},nr={Recruit:["rsvp","chat","requests"],"Squad Leader":["rsvp","chat","requests","commit"],Captain:["rsvp","chat","requests","commit","supplies","missions"],Commander:["rsvp","chat","requests","commit","supplies","missions","invite","moderate"],General:Object.keys(_t),Administrator:Object.keys(_t)},_i={Admin:"Administrator",Contributor:"Commander",Viewer:"Recruit"},It=e=>!!e&&Rn.includes(e.role),St=e=>tr.includes(e)?e:_i[e]||"Recruit";function Lt(e){try{let n=JSON.parse(e.perms||"{}");return n&&typeof n=="object"&&!Array.isArray(n)?n:{}}catch{return{}}}function hi(e){let n=Lt(e);return Object.fromEntries(Object.entries(n).filter(([s])=>s in _t))}var Fo=["Rainbow RGB","Donor Gold"],qo=e=>Lt(e)._rainbow===!0;function Bo(e,n,s){let o=oe(e,n);if(!o)throw new Error("Crew member not found.");let d=Lt(o);return s?d._rainbow=!0:delete d._rainbow,e.run("UPDATE users SET perms = ?, updated_at = ? WHERE id = ?",[JSON.stringify(d),Date.now(),n]),oe(e,n)}var fi=1440*60*1e3,er=e=>Number(Lt(e)._renamedAt)||0,mi=e=>er(e)?er(e)+fi:0;function jo(e){let n=Math.max(1,Math.ceil(e/6e4)),s=Math.floor(n/60);return s?n%60?`${s} h ${n%60} min`:`${s} h`:`${n} min`}function rr(e){if(!e)return[];let n=St(e.role);if(Rn.includes(n))return[...Object.keys(_t),"ranks"];let s=hi(e);return Object.keys(_t).filter(o=>o in s?!!s[o]:nr[n].includes(o))}function Go(e,n){return n==="view"?!!e:rr(e).includes(n)}function Ho(e,n){return e?!n||n.id===e.id||It(e)?!0:yn[St(e.role)]>=yn[St(n.role)]:!1}function ir(e){return e&&{...e,role:St(e.role),level:yn[St(e.role)],can:rr(e),overrides:hi(e),renamedAt:er(e),nextRenameAt:mi(e),rainbow:qo(e)}}function Nn(e){return e.all("SELECT * FROM users WHERE deleted = 0 ORDER BY created_at").map(ir)}function oe(e,n){return ir(e.get("SELECT * FROM users WHERE id = ? AND deleted = 0",[n]))}function Ei(e,{name:n,callsign:s="",role:o="Recruit"}){if(n=String(n||"").trim(),!n)throw new Error("Crew member needs a name.");let d=Date.now(),_={id:$o.randomUUID(),name:n,callsign:String(s).trim(),role:St(o),perms:"{}",created_at:d,updated_at:d,deleted:0};return e.upsert("users",_),ir(_)}function Wo(e,n,s,{self:o=!1}={}){let d=oe(e,n);if(!d)throw new Error("Crew member not found.");let _=s.name!=null?String(s.name).trim().slice(0,60):d.name,g=s.callsign!=null?String(s.callsign).trim().slice(0,16):d.callsign;if(!_)throw new Error("Crew member needs a name.");if(_===d.name&&g===(d.callsign||""))return d;let S=Date.now(),p=d.perms;if(o){let P=mi(d);if(P>S)throw new Error(`You can change your name and callsign once every 24 hours. Next change in ${jo(P-S)}.`);p=JSON.stringify({...Lt(d),_renamedAt:S})}return e.run("UPDATE users SET name = ?, callsign = ?, perms = ?, updated_at = ? WHERE id = ?",[_,g,p,S,n]),oe(e,n)}function pi(e){return Nn(e).filter(It).length}function Yo(e,n,s){let o=oe(e,n);if(!o)throw new Error("Crew member not found.");if(!tr.includes(s))throw new Error("Unknown rank.");if(It(o)&&!Rn.includes(s)&&pi(e)<=1)throw new Error("The crew needs at least one General or Administrator.");return e.run("UPDATE users SET role = ?, updated_at = ? WHERE id = ?",[s,Date.now(),n]),oe(e,n)}function Xo(e,n,s,o){let d=oe(e,n);if(!d)throw new Error("Crew member not found.");if(!(s in _t))throw new Error("Unknown permission.");if(It(d))throw new Error(`${d.role}s always hold every permission.`);let _=Lt(d);return o==null||!!o===nr[d.role].includes(s)?delete _[s]:_[s]=!!o,e.run("UPDATE users SET perms = ?, updated_at = ? WHERE id = ?",[JSON.stringify(_),Date.now(),n]),oe(e,n)}function Ko(e,n){let s=oe(e,n),o=JSON.stringify({...s&&s.renamedAt?{_renamedAt:s.renamedAt}:{},...s&&s.rainbow?{_rainbow:!0}:{}});return e.run("UPDATE users SET perms = ?, updated_at = ? WHERE id = ?",[o,Date.now(),n]),oe(e,n)}function Vo(e,n){let s=oe(e,n);if(s){if(It(s)&&pi(e)<=1)throw new Error("The crew needs at least one General or Administrator.");e.run("UPDATE users SET deleted = 1, updated_at = ? WHERE id = ?",[Date.now(),n]),e.run("UPDATE items SET assigned_to = '', updated_at = ? WHERE assigned_to = ?",[Date.now(),n])}}function Jo(e){let n=e.getSetting("current_user");return n&&oe(e,n)||Nn(e)[0]||null}function zo(e,n){if(!oe(e,n))throw new Error("Crew member not found.");e.setSetting("current_user",n)}function Zo(e){for(let[n,s]of Object.entries(_i))e.run("UPDATE users SET role = ?, updated_at = ? WHERE role = ?",[s,Date.now(),n]);if(Nn(e).length===0){let n=Ei(e,{name:"Administrator",callsign:"ADMIN",role:"Administrator"});e.setSetting("current_user",n.id),e.setSetting("seed_user",n.id)}}wi.exports={DONOR_THEMES:Fo,setRainbow:Bo,RANKS:tr,TOP:Rn,LEVEL:yn,PERMISSIONS:_t,RANK_DEFAULTS:nr,list:Nn,get:oe,create:Ei,update:Wo,RENAME_EVERY:fi,setRank:Yo,setPermission:Xo,resetPermissions:Ko,remove:Vo,current:Jo,setCurrent:zo,ensureSeed:Zo,can:Go,canTouch:Ho,permsOf:rr,isTop:It}});var gi=H((Kl,Ti)=>{var or={users:"id",events:"id",items:"id",countdown_meta:"event_id",rsvps:"id",messages:"id",requests:"id",loadouts:"id",presence:"user_id"},ea=new Set(["requests","loadouts","presence"]);function ta(e,n=0){let s={};for(let o of Object.keys(or))s[o]=e.all(`SELECT * FROM ${o} WHERE updated_at > ?`,[n]);return s}function na(e,n,s){let o=0;for(let[d,_]of Object.entries(or)){let g=n&&n[d]||[];if(!g.length)continue;let S=e.all(`PRAGMA table_info(${d})`).map(p=>p.name);for(let p of g){if(!p||typeof p!="object"||!p[_]||!Number.isFinite(Number(p.updated_at)))continue;let P=e.get(`SELECT ${d==="requests"?"*":"updated_at"} FROM ${d} WHERE ${_} = ?`,[p[_]]);if(!P||Number(p.updated_at)>Number(P.updated_at)){let D={};for(let se of S)se in p&&(D[se]=p[se]);e.upsert(d,D),o++,s&&!P?s(d,D):s&&d==="requests"&&s(d,D,P)}}}return o}Ti.exports={TABLES:or,OPTIONAL:ea,snapshot:ta,merge:na}});var ur=H((Vl,Ai)=>{var{TABLES:ar,OPTIONAL:lr,merge:ra}=gi(),Li=typeof Buffer<"u",ia=e=>e.replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""),yi=e=>Li?Buffer.from(e).toString("base64url"):ia(btoa(Array.from(e,n=>String.fromCharCode(n)).join(""))),sa=e=>yi(new TextEncoder().encode(e));function oa(e){if(Li)return Buffer.from(e,"base64url").toString();let n=e.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((e.length+3)%4);return new TextDecoder().decode(Uint8Array.from(atob(n),s=>s.charCodeAt(0)))}function aa(e){let n=new Uint8Array(e);return globalThis.crypto.getRandomValues(n),yi(n)}var la="1970-01-01T00:00:00.000Z",bi=3e4,Si=1e3;function Ri({url:e,anonKey:n,secret:s,crewName:o}){let d=JSON.stringify({v:1,u:e,k:n,s,n:o||"Dead Orbit crew"});return"DORB-"+sa(d)}function ca(e){let n=String(e||"").trim().replace(/\s+/g,"");if(!n.startsWith("DORB-"))throw new Error("That is not a Dead Orbit invite code (it should start with DORB-).");let s;try{s=JSON.parse(oa(n.slice(5)))}catch{throw new Error("The invite code is damaged. Copy it again in full.")}if(s.v!==1||!/^(https:\/\/|http:\/\/127\.0\.0\.1:\d+$)/.test(s.u||"")||!s.k||!s.s)throw new Error("The invite code is incomplete. Copy it again in full.");return{url:s.u,anonKey:s.k,secret:s.s,crewName:s.n||"Dead Orbit crew"}}var ua={taken:"Your crew profile is linked to another login. Ask a General or Administrator to press Reset login on your card (Crew Roster), then sync again.",closed:"This login is not linked to a crew profile, so your changes are not shared. Join again with an invite code (Crew \u2192 Join).",removed:"Your crew profile was removed from the crew.",no_name:"Enter the name your crew will see.",not_member:"This login is not on the crew. Join with a current invite code."},Ii="You were removed from the crew: no email login was saved within 24 hours of joining. Ask for an invite code and join again (Crew \u2192 Join), then save a login straight away.",da="You have been blocked from this crew, so Dead Orbit is locked on this device.",_a=7*864e5;function Ni(e,n){let s=String(e).split(".").map(Number),o=String(n).split(".").map(Number);for(let d=0;d<Math.max(s.length,o.length);d++)if((s[d]||0)!==(o[d]||0))return(s[d]||0)<(o[d]||0);return!1}var cr=class{constructor(n,{onStatus:s,onMerged:o,onNew:d,log:_=()=>{},version:g="",requireLogin:S=!1}){this.db=n,this.version=g,this.requireLogin=S,this.onStatus=s,this.onMerged=o,this.onNew=d,this.log=_,this.timer=null,this.fastTimer=null,this.pushTimer=null,this.busy=!1,this.lastError="",this.linkProblem=""}get rules(){return this.db.getSetting("cloud_rules",null)}get blocked(){return this.db.getSetting("app_blocked",null)}_setBlocked(n){let s=this.blocked;if(n){let o={reason:String(n.reason||""),at:Number(n.at)||Date.now(),crewName:this.cfg.crewName||"",url:this.cfg.url};if(JSON.stringify(s)===JSON.stringify(o))return;this.db.setSetting("app_blocked",o),this.log("Crew link: this login or device is blocked by the crew."),this.timer||this.start()}else{if(!s)return;this.db.setSetting("app_blocked",null),this.log("Crew link: no longer blocked.")}this.status()}get device(){let n=this.db.getSetting("instance_id");return n||this.db.setSetting("instance_id",n=globalThis.crypto.randomUUID()),n}get tooOld(){let n=this.rules&&this.rules.min;return!!(n&&this.version&&Ni(this.version,n))}get gate(){if(this.held)return this.held.gate;if(this.blocked)return"blocked";if(this.tooOld)return"update";if(!this.requireLogin)return"";let n=this.session,s=this.rules;if(!n||!this.member||s&&(s.member===!1||!s.me))return"signin";if(n.anon)return"save";let o=Math.max(this.db.getSetting("cloud_seen",0),this.db.getSetting("cloud_last_ok",0));return o&&Math.abs(Date.now()-o)>_a?"offline":""}async holding(n){if(this.held)return n();let s=["cloud","cloud_session","cloud_member","cloud_rules","app_blocked","cloud_seen","cloud_cursor","cloud_last_push","cloud_last_push_opt"].map(d=>[d,this.db.getSetting(d,null)]),o={gate:this.gate,url:this.cfg.url,on:!!(this.member&&this.session)};this.held={gate:o.gate};try{return await n()}catch(d){let _=this.blocked&&o.gate!=="blocked";if(!_||o.on&&o.url!==this.cfg.url){for(let[g,S]of s)S===null?this.db.dropSetting(g):this.db.setSetting(g,S);_&&(d=new Error("That crew has blocked you. You are still on the crew you were on."))}throw this.start(),d}finally{this.held=null,this.status()}}async _sendDevice(){try{let n=await this._rest("rpc/crew_device",{method:"POST",body:JSON.stringify({d:this.device})});return this.db.setSetting("cloud_device_for",(this.session||{}).uid||""),n&&n.at?n:null}catch(n){if(n.code!=="missing_function")throw n;return null}}get enforcing(){return!!(this.rules&&this.cfg.enabled&&this.member&&this.session)}get cfg(){return this.db.getSetting("cloud",{enabled:!1,url:"",anonKey:"",secret:"",crewName:""})}setCfg(n){let s={...this.cfg,...n};return this.db.setSetting("cloud",s),s}get session(){return this.db.getSetting("cloud_session",null)}get member(){return!!this.db.getSetting("cloud_member",!1)}status(n={}){let s=this.session,o={enabled:!!this.cfg.enabled,configured:!!(this.cfg.url&&this.cfg.anonKey),signedIn:!!s,email:s?s.email:"",anonymous:!!(s&&s.anon),member:this.member,crewName:this.cfg.crewName||"",lastSync:this.db.getSetting("cloud_last_ok",0),error:this.lastError,missingTables:[...this.missing||[]],ranksChecked:!!this.rules,linkedAs:this.rules&&this.rules.me||"",linkBy:s&&s.anon&&this.rules&&this.rules.linkBy||0,removed:!!(this.rules&&this.rules.removed),linkProblem:this.linkProblem,blocked:this.blocked,canBlock:!!(this.rules&&this.rules.rules>=4),canSetMin:!!(this.rules&&this.rules.rules>=5),canRemove:!!(this.rules&&this.rules.rules>=6),canReset:!!(this.rules&&this.rules.rules>=7),minVersion:this.rules&&this.rules.min||"",gate:this.gate,...n};return this.onStatus&&this.onStatus(o),o}_base(){let n=String(this.cfg.url||"").replace(/\/+$/,"");if(!/^https:\/\//.test(n)&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(n))throw new Error("Enter your Supabase project URL (https://...).");if(!this.cfg.anonKey)throw new Error("Enter your Supabase anon key.");return n}async _authCall(n,s){let o=await fetch(`${this._base()}/auth/v1/${n}`,{method:"POST",headers:{apikey:this.cfg.anonKey,"Content-Type":"application/json"},body:JSON.stringify(s)}),d=await o.json().catch(()=>({}));if(!o.ok){let _=d.error_description||d.msg||d.message||d.error||`Request failed (${o.status})`,g=new Error(/invalid login credentials/i.test(_)?"Wrong email or password.":_);throw g.code=d.error_code||d.code||o.status,g.refused=o.status>=400&&o.status<500&&o.status!==429,g}return d}_keepSession(n,s){let o=n.user||{},d={email:o.email||s||"",anon:!!o.is_anonymous||!s,uid:o.id||"",meta:o.user_metadata||{},access:n.access_token,refresh:n.refresh_token,expires:Date.now()+(n.expires_in||3600)*1e3};return this.db.setSetting("cloud_session",d),d}async signIn(n,s){let o=await this._authCall("token?grant_type=password",{email:n,password:s});return this._keepSession(o,n),this.status()}async signUp(n,s){if(String(s||"").length<6)throw new Error("Choose a password of at least 6 characters.");let o=await this._authCall("signup",{email:n,password:s});if(!o.access_token){let d=new Error(`Account created. Supabase sent a confirmation email to ${n}: open the link in it, then press the button here again.`);throw d.needsConfirm=!0,d}return this._keepSession(o,n),this.status()}async signInAnon(){let n;try{n=await this._authCall("signup",{})}catch(s){throw/anonymous sign-ins are disabled/i.test(s.message)?new Error("This crew only accepts email logins. Ask the person who invited you to turn on anonymous sign-ins in Supabase (Authentication \u2192 Sign In / Providers)."):s}if(!n.access_token)throw new Error("The crew server did not accept the join. Try again.");return this._keepSession(n,""),this.status()}async signInOrUp(n,s){try{return await this.signIn(n,s)}catch(o){if(/email not confirmed/i.test(o.message))throw new Error(`Confirm your email first: open the link Supabase sent to ${n}, then try again.`);if(!/wrong email or password/i.test(o.message))throw o;try{return await this.signUp(n,s)}catch(d){throw/already registered|already exists/i.test(d.message)?new Error("Wrong password for that email."):d}}}signOut(){let n=this.session;return this.db.setSetting("cloud_session",null),this.db.setSetting("cloud_rules",null),(!n||n.anon)&&this.db.setSetting("cloud_member",!1),this.stop(),this.status()}async _token(){let n=this.session;if(!n)throw new Error("Sign in to the crew link first.");if(Date.now()>n.expires-6e4)try{n=this._keepSession(await this._authCall("token?grant_type=refresh_token",{refresh_token:n.refresh}),n.email)}catch(s){if(!s.refused)throw s;if(this.db.setSetting("cloud_session",null),n.anon&&this.cfg.secret)return await this.signInAnon(),await this.claim(!1),this.session.access;throw new Error("Your crew link sign-in expired. Sign in again.")}return n.access}async _rest(n,s={}){let o=await this._token(),d=await fetch(`${this._base()}/rest/v1/${n}`,{...s,headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${o}`,"Content-Type":"application/json",...this.version?{"x-dorb-version":this.version}:{},...s.headers||{}}});if(!d.ok){let _=(await d.text()).slice(0,300),g=n.split(/[?/]/)[0];if(d.status===404&&lr.has(g)&&/relation|schema cache|could not find the table/i.test(_)){let S=new Error(`The crew server has no ${g} table yet.`);throw S.code="missing_table",S}if(d.status===404&&/^rpc\/crew_(whoami|bind|handoff_token|linked|unlink|device|block|unblock|blocked|set_min|versions|reset_code)/.test(n)){let S=new Error("The crew server does not check ranks yet (run the setup SQL from 1.03 in Supabase).");throw S.code="missing_function",S}if(d.status===404&&/claim_crew|relation|schema cache/i.test(_))throw new Error("The Supabase project is missing the Dead Orbit tables. Copy the setup SQL (Settings \u2192 Internet Crew Link \u2192 Copy setup SQL) and run it in the project SQL Editor.");if(/permission denied for table/i.test(_))throw new Error("The Supabase project is missing table permissions. Copy the setup SQL (Settings \u2192 Internet Crew Link \u2192 Copy setup SQL) and run it again in the project SQL Editor.");if(/row-level security/i.test(_)&&s.method==="POST"){let S=new Error("The crew server refused this change.");throw S.refused=!0,S}throw d.status===401||d.status===403||/row-level security/i.test(_)?new Error("The server refused access. Make sure you joined the crew with a current invite code."):new Error(`Server error ${d.status}: ${_}`)}return d.status===204?null:d.json().catch(()=>null)}_crewKey(){return String(this.cfg.url||"").replace(/^https?:\/\//,"").replace(/\/+$/,"")}profileId(){let n=this.session,s=n&&n.meta&&n.meta.dorb_profiles;return s&&s[this._crewKey()]||null}async linkProfile(n){let s=this.session;if(!s||s.anon||!n)return!1;let o={...s.meta&&s.meta.dorb_profiles||{},[this._crewKey()]:n},d=await this._token(),_=await fetch(`${this._base()}/auth/v1/user`,{method:"PUT",headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${d}`,"Content-Type":"application/json"},body:JSON.stringify({data:{dorb_profiles:o}})}),g=await _.json().catch(()=>({}));if(!_.ok)throw new Error(g.msg||g.message||g.error_description||`Saving the login failed (${_.status})`);return this.db.setSetting("cloud_session",{...this.session,meta:g.user_metadata||{...s.meta||{},dorb_profiles:o}}),!0}async resetPassword(n,s,o,{url:d,anonKey:_}=this.cfg){if(n=String(n||"").trim(),!n||!String(s||"").trim())throw new Error("Enter your email and the reset code.");if(String(o||"").length<6)throw new Error("Choose a new password of at least 6 characters.");let g=String(d||"").replace(/\/+$/,"");if(!g||!_)throw new Error("Paste your crew's invite code first.");let S=await fetch(`${g}/rest/v1/rpc/crew_reset_password`,{method:"POST",headers:{apikey:_,.../^eyJ/.test(_)?{Authorization:`Bearer ${_}`}:{},"Content-Type":"application/json"},body:JSON.stringify({email:n,code:String(s),password:String(o)})}),p=await S.json().catch(()=>null);if(S.status===404)throw new Error("Your crew server cannot reset passwords yet. Ask a General or Administrator to run the newest setup SQL (Settings \u2192 Internet Crew Link \u2192 Copy setup SQL).");if(!S.ok)throw new Error(p&&(p.message||p.msg)||`Resetting the password failed (${S.status})`);if(!p||!p.ok)throw new Error({short:"Choose a new password of at least 6 characters.",used:"That reset code is used up after 5 wrong tries. Ask for a new one."}[p&&p.why]||"That email and reset code do not match, or the code was used or ran out (codes last 24 hours). Check both, or ask for a new code.");return!0}async changePassword(n){let s=this.session;if(!s||s.anon)throw new Error("You joined with just an invite code, so there is no password to change. Save a login first.");if(String(n||"").length<6)throw new Error("Choose a new password of at least 6 characters.");let o=await this._token(),d=await fetch(`${this._base()}/auth/v1/user`,{method:"PUT",headers:{apikey:this.cfg.anonKey,Authorization:`Bearer ${o}`,"Content-Type":"application/json"},body:JSON.stringify({password:String(n)})}),_=await d.json().catch(()=>({}));if(!d.ok){let g=_.msg||_.message||_.error_description||`Changing the password failed (${d.status})`;throw new Error(/different from the old/i.test(g)?"That is already your password. Choose a different one.":/reauthenticat/i.test(g)?"The crew server wants you to sign in again first. Sign out, sign back in, then change it.":g)}return!0}async saveLogin(n,s){if(!this.member||!this.cfg.secret)throw new Error("Join a crew first.");let o=this.session,d=this.rules&&this.rules.me?await this.handoffToken():null;try{await this.signInOrUp(n,s),await this.claim(!1),this.rules&&await this.bind(this._profile(),d)}catch(_){throw this.db.setSetting("cloud_session",o),this.db.setSetting("cloud_member",!0),_}return this.status()}async claim(n){let s=this.cfg.secret;if(n&&!s&&(s=this.setCfg({secret:aa(24)}).secret),!s)throw new Error("No invite secret. Join with an invite code.");let o=await this._sendDevice(),d=await this._rest("rpc/claim_crew",{method:"POST",body:JSON.stringify({code:s,make_new:!!n})});if(d==="denied"&&!n&&this.session&&!this.session.anon&&await this.recover())return"joined";if(d==="created"||d==="joined")return this.db.setSetting("cloud_member",!0),this._setBlocked(null),d;throw d==="blocked"?(this._setBlocked(o||{}),Object.assign(new Error(da),{code:"blocked"})):d==="old"?(await this.checkRules(),Object.assign(new Error(`This version of Dead Orbit is too old for this crew. Update to ${this.rules&&this.rules.min||"the newest version"} or later first.`),{code:"old"})):n?new Error("This Supabase project already has a crew. Ask its admin for an invite code and use Join instead."):d==="removed"?Object.assign(new Error(Ii),{code:"removed"}):new Error("The invite code was not accepted. Ask for a new one.")}async recover(){let n=await this._rest("rpc/crew_code",{method:"POST",body:"{}"}).catch(()=>null);return!n||typeof n!="string"?!1:(this.setCfg({secret:n}),this.db.setSetting("cloud_member",!0),!0)}async checkRules(){let n=null;try{n=await this._rest("rpc/crew_whoami",{method:"POST",body:"{}"})}catch(o){if(o.code!=="missing_function")throw o}let s=n&&n.rules?{rules:n.rules,me:n.me||null,claimOpen:!!n.claimOpen,linkBy:Number(n.linkBy)||0,removed:!!n.removed,codeAt:Number(n.codeAt)||0,member:n.member!==!1,min:/^[\d.]+$/.test(n.min||"")?n.min:""}:null;return s&&this.db.setSetting("cloud_seen",Date.now()),this.db.setSetting("cloud_rules",s),s&&n.blocked?this._setBlocked(n.blocked):s&&s.rules>=4&&this.blocked&&this.blocked.url===this.cfg.url&&this._setBlocked(null),s}async bind(n,s){let o=n?{id:n.id,name:n.name,callsign:n.callsign||"",role:n.role,perms:n.perms||"{}",created_at:n.created_at,updated_at:n.updated_at}:{},d=await this._rest("rpc/crew_bind",{method:"POST",body:JSON.stringify({profile:o,handoff:s||null})});if(d&&d.ok){this.linkProblem="";let _=this.rules;_&&this.db.setSetting("cloud_rules",{..._,me:d.id})}else this.linkProblem=ua[d&&d.why||""]||"The crew server did not link this login to your profile.";return d||{ok:!1,why:"error"}}async handoffToken(){return this._rest("rpc/crew_handoff_token",{method:"POST",body:"{}"}).catch(()=>null)}_profile(){let n=this.db.getSetting("current_user");return n&&this.db.get("SELECT * FROM users WHERE id = ? AND deleted = 0",[n])||null}async _link(){let n=await this.checkRules();if(this.blocked||this.tooOld)return;if(n&&n.rules>=4){this.db.getSetting("cloud_device_for","")!==this.session.uid&&await this._sendDevice();let o=`${this.cfg.url}|${n.codeAt}`;n.codeAt&&this.db.getSetting("cloud_code_at","")!==o&&await this.recover()&&this.db.setSetting("cloud_code_at",o)}if(n&&n.removed){this.linkProblem=Ii;return}if(!n||n.me)return;let s=this._profile();s&&await this.bind(s)}invite(){let n=this.cfg;if(!this.member||!n.secret)throw new Error("Set up or join a crew link first.");return Ri({url:n.url,anonKey:n.anonKey,secret:n.secret,crewName:n.crewName})}_missing(n){this.missing||(this.missing=new Set),this.warned||(this.warned=new Set),this.warned.has(n)||(this.warned.add(n),this.log(`Crew link: the crew server has no "${n}" table yet, so ${n} stay on this device. Copy the setup SQL (Settings \u2192 Internet Crew Link) and run it in Supabase to share them.`)),this.missing.add(n)}async push(){let n=this.db.getSetting("cloud_last_push",0),s=this.db.getSetting("cloud_last_push_opt",{}),o=Date.now();for(let[d,_]of Object.entries(ar)){let g=lr.has(d),S=this.db.all(`SELECT * FROM ${d} WHERE updated_at > ?`,[g?s[d]||0:n]);try{for(let p=0;p<S.length;p+=500){let P=S.slice(p,p+500);try{await this._upload(d,_,P)}catch(D){if(!D.refused||P.length===1)throw D;for(let se of P)try{await this._upload(d,_,[se])}catch(L){if(!L.refused)throw L;this.refusedRow(d,se,L)}}}g&&(s[d]=o,S.length&&this.missing&&this.missing.delete(d))}catch(p){if(g&&p.code==="missing_table"){this._missing(d);continue}throw p}}this.db.setSetting("cloud_last_push",o),this.db.setSetting("cloud_last_push_opt",s)}async _upload(n,s,o){return this._rest(`${n}?on_conflict=${s}`,{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(o)})}refusedRow(n,s,o){this.log(`Crew link: the crew server refused a change in ${n} (${s[ar[n]]}): ${o.message}`)}async pull(n=Object.keys(ar)){let s=this.db.getSetting("cloud_cursor",{}),o=0;for(let d of n){let _=s[d]||la;for(;;){let g=new Date(Math.max(0,Date.parse(_)-bi)).toISOString(),S;try{S=await this._rest(`${d}?select=*&synced_at=gt.${encodeURIComponent(g)}&order=synced_at.asc&limit=${Si}`)||[]}catch(p){if(lr.has(d)&&p.code==="missing_table"){this._missing(d),S=null;break}throw p}if(this.missing&&this.missing.delete(d),o+=ra(this.db,{[d]:S},this.onNew),S.length&&(_=S[S.length-1].synced_at),S.length<Si||Date.parse(_)-bi<=Date.parse(g))break}s[d]=_}return this.db.setSetting("cloud_cursor",s),o}async syncNow(n){if(this.busy)return this.status();if(this.blocked||this.tooOld)return this._askBlocked();if(!this.cfg.enabled||!this.session||!this.member)return this.status();this.busy=!0;try{if(await this._link(),this.blocked||this.tooOld)return this.status();await this.push();let s=await this.pull(n);return this.lastError="",this.db.setSetting("cloud_last_ok",Date.now()),s&&this.onMerged&&this.onMerged(s),this.status({changed:s})}catch(s){return s.message!==this.lastError&&this.log("Crew link: "+s.message),this.lastError=s.message,this.status({error:s.message})}finally{this.busy=!1}}async _askBlocked(){if(!this.cfg.url||!this.session)return this.status();this.busy=!0;try{await this.checkRules(),this.lastError=""}catch(n){this.lastError=n.code==="blocked"?"":n.message}finally{this.busy=!1}return this.status()}changed(){!this.cfg.enabled||!this.session||!this.member||(clearTimeout(this.pushTimer),this.pushTimer=setTimeout(()=>this.syncNow(["messages","rsvps","requests","loadouts"]),700))}setFast(n){clearInterval(this.fastTimer),this.fastTimer=n?setInterval(()=>this.syncNow(["messages","rsvps"]),3e3):null}resetCursors(){this.db.setSetting("cloud_cursor",{}),this.db.setSetting("cloud_last_push",0),this.db.setSetting("cloud_last_push_opt",{})}start(){clearInterval(this.timer),!(!this.cfg.enabled&&!this.blocked)&&(this.timer=setInterval(()=>this.syncNow(),15e3),this.syncNow())}stop(){clearInterval(this.timer),clearInterval(this.fastTimer),clearTimeout(this.pushTimer),this.timer=this.fastTimer=null}};Ai.exports={CloudSync:cr,makeInvite:Ri,parseInvite:ca,olderVersion:Ni}});var _r=H((Jl,Qi)=>{var Wt=[86400,43200,3600];function ha(e){let n=e<0,s=Math.floor(Math.abs(e)/1e3),o=Math.floor(s/86400);s-=o*86400;let d=Math.floor(s/3600);s-=d*3600;let _=Math.floor(s/60);return{past:n,days:o,hours:d,minutes:_,seconds:s-_*60}}function Oi(e,n){try{let s=JSON.parse(e);return Array.isArray(s)?s:n}catch{return n}}function ki(e){if(!Array.isArray(e))return Wt;let n=[...new Set(e.map(Number).filter(s=>Number.isFinite(s)&&s>0))].sort((s,o)=>o-s);return n.length?n:Wt}function fa(e,n,s=Date.now(),o){e.upsert("countdown_meta",{event_id:n,baseline_at:s,milestones:JSON.stringify(ki(o)),fired:"[]",updated_at:Date.now()})}function dr(e,n){let s=e.get("SELECT * FROM countdown_meta WHERE event_id = ?",[n]);return s?{...s,milestones:Oi(s.milestones,Wt),fired:Oi(s.fired,[])}:{event_id:n,baseline_at:Date.now(),milestones:Wt,fired:[]}}function ma(e,n,s){let o=dr(e,n);e.upsert("countdown_meta",{event_id:n,baseline_at:o.baseline_at||Date.now(),milestones:JSON.stringify(s?ki(s):o.milestones),fired:"[]",updated_at:Date.now()})}function Ea(e,n,s=Date.now()){let o=e.starts_at-n.baseline_at;return o<=0?s>=e.starts_at?1:0:Math.min(1,Math.max(0,(s-n.baseline_at)/o))}function pa(e){return e<=0?"launched":e<=36e5?"critical":e<=864e5?"warning":"nominal"}function vi(e){return e===0?"Launch":e%86400===0?`T-${e/86400}d`:e%3600===0?`T-${e/3600}h`:`T-${Math.round(e/60)}m`}function Ci(e,n,s=Date.now()){return[...n.milestones,0].map(d=>{let _=e.starts_at-d*1e3;return{sec:d,label:vi(d),at:_,due:s>=_,fired:n.fired.includes(d)}})}function wa(e,n,s=Date.now()){let o=[];for(let d of n){let _=dr(e,d.id),g=[];for(let S of Ci(d,_,s))!S.due||S.fired||(g.push(S.sec),s-S.at<10*6e4&&o.push({event:d,alert:S}));g.length&&e.run("UPDATE countdown_meta SET fired = ?, updated_at = ? WHERE event_id = ?",[JSON.stringify([..._.fired,...g]),s,d.id])}return o}Qi.exports={DEFAULT_MILESTONES:Wt,breakdown:ha,initMeta:fa,getMeta:dr,resetMeta:ma,progress:Ea,urgency:pa,label:vi,alertsFor:Ci,collectDue:wa}});var Mi=H((zl,Ui)=>{var Ta=Ne(),Di=_r();function ga(e,{includePast:n=!0}={}){let s=e.all("SELECT * FROM events WHERE deleted = 0 ORDER BY starts_at");return n?s:s.filter(o=>o.starts_at>Date.now())}function hr(e,n){return e.get("SELECT * FROM events WHERE id = ? AND deleted = 0",[n])}function xi(e){let n=String(e.name||"").trim(),s=Number(e.starts_at);if(!n)throw new Error("Mission needs a name.");if(!Number.isFinite(s)||s<=0)throw new Error("Mission needs a valid date and time.");return{name:n,starts_at:s,description:String(e.description||"").trim(),location:String(e.location||"").trim()}}function ba(e,n,s=""){let o=xi(n),d=Date.now(),_={id:Ta.randomUUID(),...o,created_by:s,created_at:d,updated_at:d,deleted:0};return e.upsert("events",_),Di.initMeta(e,_.id,d,n.milestones),_}function Sa(e,n,s){let o=hr(e,n);if(!o)throw new Error("Mission not found.");let d=xi({...o,...s});return e.run("UPDATE events SET name = ?, starts_at = ?, description = ?, location = ?, updated_at = ? WHERE id = ?",[d.name,d.starts_at,d.description,d.location,Date.now(),n]),(d.starts_at!==o.starts_at||s.milestones)&&Di.resetMeta(e,n,s.milestones),hr(e,n)}function Ia(e,n){let s=Date.now();e.run("UPDATE events SET deleted = 1, updated_at = ? WHERE id = ?",[s,n]),e.run("UPDATE items SET deleted = 1, updated_at = ? WHERE event_id = ?",[s,n])}Ui.exports={list:ga,get:hr,create:ba,update:Sa,remove:Ia}});var Bi=H((Zl,qi)=>{var La=Ne(),fr=["container","ammo","tool","food","tech","medical","fuel","other"],Yt=e=>e==="crate"?"container":e;function Pi(e){return e.qty_committed>=e.qty_needed?"Complete":e.qty_committed>0?"In Progress":"Needed"}function mr(e){return{...e,status:Pi(e),ratio:e.qty_needed?Math.min(1,e.qty_committed/e.qty_needed):1}}function $i(e,n){return e.all("SELECT * FROM items WHERE event_id = ? AND deleted = 0 ORDER BY created_at",[n]).map(mr)}function An(e,n){let s=e.get("SELECT * FROM items WHERE id = ? AND deleted = 0",[n]);return s?mr(s):null}var On=(e,n,s)=>{let o=Math.floor(Number(e));return Number.isFinite(o)?Math.max(n,o):s};function ya(e,n,s,o=""){let d=String(s.name||"").trim();if(!d)throw new Error("Item needs a name.");if(!e.get("SELECT id FROM events WHERE id = ? AND deleted = 0",[n]))throw new Error("Mission not found.");let _=Date.now(),g={id:La.randomUUID(),event_id:n,name:d,category:fr.includes(Yt(s.category))?Yt(s.category):"container",qty_needed:On(s.qty_needed,1,1),qty_committed:On(s.qty_committed,0,0),assigned_to:String(s.assigned_to||""),notes:String(s.notes||"").trim(),created_by:String(o||""),created_at:_,updated_at:_,deleted:0};return e.upsert("items",g),mr(g)}function Fi(e,n,s){let o=An(e,n);if(!o)throw new Error("Item not found.");let d=s.name!=null?String(s.name).trim():o.name;if(!d)throw new Error("Item needs a name.");return e.run("UPDATE items SET name = ?, category = ?, qty_needed = ?, qty_committed = ?, assigned_to = ?, notes = ?, updated_at = ? WHERE id = ?",[d,fr.includes(Yt(s.category))?Yt(s.category):Yt(o.category),s.qty_needed!=null?On(s.qty_needed,1,o.qty_needed):o.qty_needed,s.qty_committed!=null?On(s.qty_committed,0,o.qty_committed):o.qty_committed,s.assigned_to!=null?String(s.assigned_to):o.assigned_to,s.notes!=null?String(s.notes).trim():o.notes,Date.now(),n]),An(e,n)}function Ra(e,n,s){let o=An(e,n);if(!o)throw new Error("Item not found.");return Fi(e,n,{qty_committed:Math.max(0,o.qty_committed+Math.round(Number(s)||0))})}function Na(e,n){e.run("UPDATE items SET deleted = 1, updated_at = ? WHERE id = ?",[Date.now(),n])}function Aa(e,n){let s=$i(e,n),o=s.filter(d=>d.status==="Complete").length;return{total:s.length,done:o,partial:s.filter(d=>d.status==="In Progress").length}}qi.exports={CATEGORIES:fr,listForEvent:$i,get:An,create:ya,update:Fi,commit:Ra,remove:Na,summary:Aa,status:Pi}});var Xi=H((ec,Yi)=>{var Gi=["going","maybe","no"],ji=(e,n)=>String(e||"").replace(/\s+/g," ").trim().slice(0,n);function Hi(e,n,s){if(!e.get("SELECT id FROM events WHERE id = ? AND deleted = 0",[n]))throw new Error("Mission not found.");if(!e.get("SELECT id FROM users WHERE id = ? AND deleted = 0",[s]))throw new Error("Crew member not found.")}function Wi(e,n,s,o){let d=`${n}:${s}`,_=e.get("SELECT * FROM rsvps WHERE id = ?",[d])||{},g={id:d,event_id:n,user_id:s,status:_.status||"going",ship:_.ship||"",cargo:_.cargo?1:0,cargo_note:_.cargo_note||"",deleted:_.deleted===void 0?0:_.deleted,...o,updated_at:Date.now()};e.upsert("rsvps",g)}function Oa(e,n,s,o){Hi(e,n,s);let d=!o;if(!d&&!Gi.includes(o))throw new Error("Unknown RSVP.");return Wi(e,n,s,{status:o||"maybe",deleted:d?1:0}),Er(e,n)}function ka(e,n,s,{ship:o,cargo:d,cargo_note:_}={}){Hi(e,n,s);let g=e.get("SELECT status, deleted FROM rsvps WHERE id = ?",[`${n}:${s}`]),S=g&&!g.deleted;if(S&&g.status==="no")throw new Error("You said you can't go. Change your answer first.");let p={};return o!==void 0&&(p.ship=ji(o,40)),d!==void 0&&(p.cargo=d?1:0),_!==void 0&&(p.cargo_note=ji(_,80)),p.cargo===0&&(p.cargo_note=""),S||Object.assign(p,{status:"going",deleted:0}),Wi(e,n,s,p),Er(e,n)}function Er(e,n){let s=e.all("SELECT user_id, status, ship, cargo, cargo_note FROM rsvps WHERE event_id = ? AND deleted = 0",[n]),o=Object.fromEntries(s.map(S=>[S.user_id,S])),_=e.all("SELECT id, name, callsign, role FROM users WHERE deleted = 0 ORDER BY name").map(S=>{let p=o[S.id],P=p&&p.status!=="no";return{user_id:S.id,name:S.name,callsign:S.callsign,status:p?p.status:null,ship:P&&p.ship||"",cargo:P&&!!p.cargo,cargo_note:P&&p.cargo&&p.cargo_note||""}}),g=S=>_.filter(p=>p.status===S).length;return{list:_,going:g("going"),maybe:g("maybe"),no:g("no"),pending:g(null),ships:_.filter(S=>S.ship).length,haulers:_.filter(S=>S.cargo).length}}function va(e,n){let s=e.all("SELECT user_id, ship FROM rsvps WHERE ship != '' AND ship IS NOT NULL ORDER BY updated_at DESC"),o=[],d=[],_=new Set;for(let g of s){let S=g.ship.toLowerCase();_.has(S)||(_.add(S),(g.user_id===n?o:d).push(g.ship))}return{mine:o.slice(0,12),crew:d.slice(0,24)}}Yi.exports={STATUSES:Gi,set:Oa,setLoadout:ka,forEvent:Er,knownShips:va}});var zi=H((tc,Ji)=>{var Ca=Ne(),pr=2e3,Qa=(e,n)=>"dm:"+[String(e),String(n)].sort().join(":");function Ki(e){let n=String(e||"");if(n==="crew"||n==="announce"||n==="duel")return{kind:n};if(n.startsWith("dm:")){let s=n.slice(3).split(":");return s.length===2&&s[0]&&s[1]&&s[0]!==s[1]?{kind:"dm",ids:s}:{kind:"bad"}}return n.startsWith("rq:")?{kind:"rq",id:n.slice(3)}:n.startsWith("ack:")?{kind:"ack",id:n.slice(4)}:n==="bug"?{kind:"bug"}:n.startsWith("bugup:")?{kind:"bugup",id:n.slice(6)}:{kind:"event",id:n}}function Vi(e,n){let s=Ki(n);return s.kind==="crew"||s.kind==="announce"?!0:s.kind==="duel"||s.kind==="bug"||s.kind==="bugup"?!1:s.kind==="dm"?s.ids.every(o=>!!e.get("SELECT id FROM users WHERE id = ? AND deleted = 0",[o])):s.kind==="rq"?!!e.get("SELECT id FROM requests WHERE id = ? AND deleted = 0",[s.id]):s.kind==="ack"?!!e.get("SELECT id FROM messages WHERE id = ? AND channel = 'announce' AND deleted = 0",[s.id]):s.kind==="event"?!!e.get("SELECT id FROM events WHERE id = ? AND deleted = 0",[s.id]):!1}function Da(e,n,s=300){return e.all("SELECT * FROM messages WHERE channel = ? AND deleted = 0 ORDER BY created_at DESC LIMIT ?",[n,s]).reverse()}function xa(e,n,s,o){if(o=String(o||"").replace(/\r\n/g,`
`).trim(),!o)throw new Error("Message is empty.");if(o.length>pr)throw new Error(`Messages can be up to ${pr} characters.`);if(!Vi(e,n))throw new Error("Channel not found.");let d=Date.now(),_={id:Ca.randomUUID(),channel:n,user_id:s,body:o,created_at:d,updated_at:d,deleted:0};return e.upsert("messages",_),_}function Ua(e,n){return e.get("SELECT * FROM messages WHERE id = ? AND deleted = 0",[n])}function Ma(e,n){e.run("UPDATE messages SET deleted = 1, body = '', updated_at = ? WHERE id = ?",[Date.now(),n])}function Pa(e){return Object.fromEntries(e.all("SELECT channel, MAX(created_at) AS at, COUNT(*) AS n FROM messages WHERE deleted = 0 GROUP BY channel").map(n=>[n.channel,{at:n.at,n:n.n}]))}function $a(e){return e.all("SELECT channel, MAX(created_at) AS at, COUNT(*) AS n FROM messages WHERE deleted = 0 AND (channel LIKE 'dm:%' OR channel LIKE 'rq:%') GROUP BY channel ORDER BY at DESC")}function Fa(e){let n={};for(let s of e.all("SELECT channel, user_id FROM messages WHERE deleted = 0 AND channel LIKE 'ack:%'")){let o=s.channel.slice(4);(n[o]=n[o]||[]).includes(s.user_id)||n[o].push(s.user_id)}return n}Ji.exports={MAX:pr,dmChannel:Qa,parse:Ki,channelOk:Vi,list:Da,send:xa,get:Ua,remove:Ma,latest:Pa,privateChannels:$a,acks:Fa}});var ss=H((nc,is)=>{var qa=Ne(),Zi=["ore","item","ship","service","other"],es=["SCU","cSCU","pieces","units","aUEC"],ts=["open","claimed","done","cancelled"],ns={ore:{qty:!0,units:["SCU","cSCU","pieces"],location:!0,mission:!0},item:{qty:!0,units:[],location:!0,mission:!0},ship:{qty:!0,units:["aUEC"],location:!1,mission:!0},service:{qty:!1,units:[],location:!0,mission:!0},other:{qty:!0,units:[],location:!1,mission:!1}},wr=(e,n)=>String(e??"").replace(/\s+/g," ").trim().slice(0,n);function Tr(e,n){return e.get("SELECT * FROM requests WHERE id = ? AND deleted = 0",[n])}function Ba(e){return e.all(`SELECT * FROM requests WHERE deleted = 0
    ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'claimed' THEN 1 ELSE 2 END, urgent DESC, created_at DESC`)}function rs(e,n={}){let s=wr(e.title!=null?e.title:n.title,60);if(!s)throw new Error("Say what you need.");let o=Zi.includes(e.kind)?e.kind:n.kind||"item",d=Number(e.qty!=null?e.qty:n.qty);d=Number.isFinite(d)&&d>0?Math.min(Math.round(d*100)/100,1e9):0;let _=es.includes(e.unit)?e.unit:e.unit===""?"":n.unit||"",g=ns[o];return g.qty||(d=0),d&&g.units.length?g.units.includes(_)||(_=g.units[0]):_="",{title:s,kind:o,qty:d,unit:_,location:g.location?wr(e.location!=null?e.location:n.location,60):"",note:wr(e.note!=null?e.note:n.note,240),event_id:g.mission?e.event_id!==void 0?String(e.event_id||""):n.event_id||"":"",urgent:(e.urgent!==void 0?e.urgent:n.urgent)?1:0}}function ja(e,n,s){let o=Date.now(),d={id:qa.randomUUID(),user_id:n,...rs(s),status:"open",claimed_by:"",claimed_at:0,created_at:o,updated_at:o,deleted:0};return e.upsert("requests",d),d}function Xt(e,n,s){let o={...n,...s,updated_at:Math.max(Date.now(),Number(n.updated_at)+1)};return e.upsert("requests",o),o}function kn(e,n){let s=Tr(e,n);if(!s)throw new Error("That request is gone.");return s}function Ga(e,n,s){let o=kn(e,n);return Xt(e,o,rs(s,o))}function Ha(e,n,s){let o=kn(e,n);if(o.status==="done"||o.status==="cancelled")throw new Error("That request is already closed.");if(o.user_id===s)throw new Error("You can\u2019t claim your own request.");if(o.status==="claimed"&&o.claimed_by&&o.claimed_by!==s)throw new Error("Someone already claimed it.");return Xt(e,o,{status:"claimed",claimed_by:s,claimed_at:Date.now()})}function Wa(e,n){let s=kn(e,n);return Xt(e,s,{status:s.status==="claimed"?"open":s.status,claimed_by:"",claimed_at:0})}function Ya(e,n,s){if(!ts.includes(s))throw new Error("Unknown status.");let o=kn(e,n),d={status:s};return s==="open"&&(d.claimed_by="",d.claimed_at=0),Xt(e,o,d)}function Xa(e,n){let s=Tr(e,n);s&&Xt(e,s,{deleted:1})}is.exports={KINDS:Zi,UNITS:es,STATUSES:ts,FIELDS:ns,get:Tr,list:Ba,create:ja,update:Ga,claim:Ha,unclaim:Wa,setStatus:Ya,remove:Xa}});var br=H((rc,cs)=>{var Ka=Ne(),Kt=(e,n)=>String(e??"").replace(/\s+/g," ").trim().slice(0,n);function gr(e,n){return e.get("SELECT * FROM loadouts WHERE id = ? AND deleted = 0",[n])}function Va(e){return e.all("SELECT * FROM loadouts WHERE deleted = 0 ORDER BY ship, updated_at DESC")}function os(e){if(!Array.isArray(e))throw new Error("That build has no parts.");let n=[];for(let s of e.slice(0,300)){if(!Array.isArray(s)||!/^\d+(\.\d+){0,6}$/.test(String(s[0])))continue;let o=Array.isArray(s[2])?s[2].slice(0,8).map(d=>Math.max(0,Math.min(1e3,Math.round(Number(d)||0)))):null;n.push(o&&o.length?[String(s[0]),Kt(s[1],120),o]:[String(s[0]),Kt(s[1],120)])}return n}function Ja(e){let n={};for(let s of["a","s","b","cost"]){let o=Number(e&&e[s]);n[s]=Number.isFinite(o)&&o>=0?Math.round(o):0}return n}function as(e,n={}){let s=Kt(e.ship!=null?e.ship:n.ship,80);if(!s)throw new Error("Pick a ship first.");let o=Kt(e.name!=null?e.name:n.name,40);if(!o)throw new Error("Give the build a name.");return{ship:s,name:o,note:Kt(e.note!=null?e.note:n.note,240),fit:JSON.stringify(e.fit!=null?os(e.fit):JSON.parse(n.fit||"[]")),stats:JSON.stringify(e.stats!=null?Ja(e.stats):JSON.parse(n.stats||"{}"))}}function za(e,n,s){let o=Date.now(),d={id:Ka.randomUUID(),user_id:n,...as(s||{}),created_at:o,updated_at:o,deleted:0};return e.upsert("loadouts",d),d}function ls(e,n,s){let o={...n,...s,updated_at:Math.max(Date.now(),Number(n.updated_at)+1)};return e.upsert("loadouts",o),o}function Za(e,n,s){let o=gr(e,n);if(!o)throw new Error("That build is gone.");return ls(e,o,as(s||{},o))}function el(e,n){let s=gr(e,n);s&&ls(e,s,{deleted:1})}cs.exports={get:gr,list:Va,create:za,update:Za,remove:el,cleanFit:os}});var hs=H((ic,_s)=>{var us=Ne(),{cleanFit:tl}=br(),yt=(e,n)=>String(e??"").replace(/\s+/g," ").trim().slice(0,n),ds=["","pledge","ingame","gift","loaner","rental","other"],Sr=300;function Ir(e,n=Date.now()){let s=yt(e&&e.ship,80);if(!s)return null;let o=[];try{o=tl(Array.isArray(e.fit)?e.fit:[])}catch{o=[]}let d={};for(let _ of["a","s","b"]){let g=Number(e.stats&&e.stats[_]);Number.isFinite(g)&&g>=0&&(d[_]=Math.round(g))}return{id:/^[\w-]{6,40}$/.test(String(e.id||""))?String(e.id):us.randomUUID(),ship:s,name:yt(e.name,40),how:ds.includes(e.how)?e.how:"",ins:yt(e.ins,20),at:yt(e.at,60),note:String(e.note==null?"":e.note).trim().slice(0,500),fit:o,build:yt(e.build,40),stats:Object.keys(d).length?d:null,added:Number(e.added)>0?Math.round(Number(e.added)):n,upd:Number(e.upd)>0?Math.round(Number(e.upd)):n}}function nl(e){let n=[],s=new Set;for(let o of(Array.isArray(e)?e:[]).slice(0,Sr)){let d=Ir(o);d&&(s.has(d.id)&&(d.id=us.randomUUID()),s.add(d.id),n.push(d))}return n}var rl=e=>[...new Set(e.map(n=>n.ship))];function il(e,n){let s=new Set(e.map(d=>d.ship)),o=[...e];for(let d of Array.isArray(n)?n:[]){let _=yt(d,80);_&&!s.has(_)&&o.length<Sr&&(s.add(_),o.push(Ir({ship:_})))}return o}_s.exports={clean:nl,cleanOne:Ir,names:rl,addMissing:il,HOW:ds,MAX:Sr}});var ps=H((sc,Es)=>{var Lr=["online","offline"];function fs(e){let n=e.getSetting("presence_mode","online");return Lr.includes(n)?n:"online"}function yr(e,n,s,o=Date.now()){if(!n)return null;let d={user_id:n,status:s,last_seen:o,updated_at:o,deleted:0};return e.upsert("presence",d),d}function sl(e,n,s,o=Date.now()){if(!Lr.includes(s))throw new Error("Status must be online or offline.");return e.setSetting("presence_mode",s),yr(e,n,s,o)}function ol(e,n,s=Date.now()){if(!n)return!1;let o=fs(e),d=e.get("SELECT status, last_seen FROM presence WHERE user_id = ?",[n]);return d&&d.status===o&&(o==="offline"||s-Number(d.last_seen)<6e4)?!1:(yr(e,n,o,s),!0)}function al(e,n,s=Date.now()){return yr(e,n,"offline",s)}function ms(e,n=Date.now()){return!!e&&!e.deleted&&e.status==="online"&&n-Number(e.last_seen)<15e4}function ll(e,n=Date.now()){return e.all("SELECT user_id, status, last_seen FROM presence WHERE deleted = 0").map(s=>({user_id:s.user_id,status:s.status,last_seen:Number(s.last_seen),online:ms(s,n)}))}Es.exports={HEARTBEAT_MS:6e4,FRESH_MS:15e4,MODES:Lr,mode:fs,setMode:sl,heartbeat:ol,goingAway:al,isOnline:ms,list:ll}});var Is=H((oc,Ss)=>{var cl=Ne(),Rt="duel",Rr=["ship","fps"],ws=["open","accepted","declined","cancelled","done"],me=(e,n)=>String(e??"").replace(/\s+/g," ").trim().slice(0,n);function Nr(e){if(!e||e.deleted||e.channel!==Rt)return null;let n={};try{n=JSON.parse(e.body)||{}}catch{return null}return{id:e.id,from:e.user_id,created_at:e.created_at,updated_at:e.updated_at,mode:Rr.includes(n.mode)?n.mode:"ship",to:String(n.to||""),ship:me(n.ship,60),location:me(n.location,80),when:Number(n.when)||0,note:me(n.note,240),status:ws.includes(n.status)?n.status:"open",taker:String(n.taker||""),takerShip:me(n.takerShip,60),takerNote:me(n.takerNote,160),winner:String(n.winner||""),score:me(n.score,40),closedBy:String(n.closedBy||""),at:Number(n.at)||0}}function Ts(e){let{id:n,from:s,created_at:o,updated_at:d,..._}=e;return JSON.stringify(_)}function vn(e,n){return Nr(e.get("SELECT * FROM messages WHERE id = ? AND channel = ? AND deleted = 0",[n,Rt]))}function gs(e){return e.all("SELECT * FROM messages WHERE channel = ? AND deleted = 0 ORDER BY created_at DESC LIMIT 400",[Rt]).map(Nr).filter(Boolean)}function Vt(e,n){let s=vn(e,n);if(!s)throw new Error("That challenge is gone.");return s}function Jt(e,n,s){let o={...n,...s},d=e.get("SELECT * FROM messages WHERE id = ?",[n.id]);return e.upsert("messages",{...d,body:Ts(o),updated_at:Math.max(Date.now(),Number(d.updated_at)+1)}),vn(e,n.id)}function bs(e){let n=Rr.includes(e.mode)?e.mode:"ship",s=me(e.ship,60);if(n==="ship"&&!s)throw new Error("Say which ship you\u2019re bringing.");let o=me(e.location,80);if(!o)throw new Error("Say where the fight is.");let d=Number(e.when)||0;if(d&&d<Date.now()-36e5)throw new Error("That time has already passed.");return{mode:n,to:String(e.to||""),ship:s,location:o,when:d,note:me(e.note,240)}}function ul(e,n,s){let o=bs(s||{});if(o.to===n)throw new Error("You can\u2019t challenge yourself.");if(o.to&&!e.get("SELECT id FROM users WHERE id = ? AND deleted = 0",[o.to]))throw new Error("That crew member is gone.");let d=Date.now(),_={id:cl.randomUUID(),channel:Rt,user_id:n,body:Ts({...o,status:"open"}),created_at:d,updated_at:d,deleted:0};return e.upsert("messages",_),vn(e,_.id)}function dl(e,n,s){let o=Vt(e,n);if(o.status!=="open")throw new Error("Only an open challenge can be changed.");let d=bs({...o,...s});if(d.to===o.from)throw new Error("You can\u2019t challenge yourself.");return Jt(e,o,d)}function _l(e,n,s,o={}){let d=Vt(e,n);if(d.status!=="open")throw new Error(d.status==="accepted"?"Someone already took this challenge.":"That challenge is closed.");if(d.from===s)throw new Error("You can\u2019t accept your own challenge.");if(d.to&&d.to!==s)throw new Error("This challenge is for someone else.");let _=me(o.ship,60);if(d.mode==="ship"&&!_)throw new Error("Say which ship you\u2019re bringing.");return Jt(e,d,{status:"accepted",taker:s,takerShip:_,takerNote:me(o.note,160),at:Date.now()})}function hl(e,n,s){let o=Vt(e,n);if(o.status!=="open")throw new Error("That challenge is no longer open.");return Jt(e,o,{status:"declined",closedBy:s,at:Date.now()})}function fl(e,n,s){let o=Vt(e,n);if(o.status!=="open"&&o.status!=="accepted")throw new Error("That challenge is already closed.");return Jt(e,o,{status:"cancelled",closedBy:s,at:Date.now()})}function ml(e,n,s,{winner:o="",score:d=""}={}){let _=Vt(e,n);if(_.status!=="accepted"&&_.status!=="done")throw new Error("The fight hasn\u2019t been accepted yet.");let g=String(o||"");if(g&&g!==_.from&&g!==_.taker)throw new Error("The winner has to be one of the two fighters.");return Jt(e,_,{status:"done",winner:g,score:me(d,40),closedBy:s,at:Date.now()})}function El(e,n){e.run("UPDATE messages SET deleted = 1, updated_at = ? WHERE id = ? AND channel = ?",[Date.now(),n,Rt])}function pl(e){let n={},s=o=>n[o]=n[o]||{w:0,l:0,d:0,ship:{w:0,l:0},fps:{w:0,l:0}};for(let o of gs(e)){if(o.status!=="done"||!o.taker)continue;if(!o.winner){s(o.from).d++,s(o.taker).d++;continue}let d=o.winner===o.from?o.taker:o.from;s(o.winner).w++,s(o.winner)[o.mode].w++,s(d).l++,s(d)[o.mode].l++}return n}Ss.exports={CHANNEL:Rt,MODES:Rr,STATUSES:ws,decode:Nr,get:vn,list:gs,create:ul,update:dl,accept:_l,decline:hl,cancel:fl,result:ml,remove:El,record:pl}});var vs=H((ac,ks)=>{var Ls=Ne(),Nt="bug",zt="bugup:",Ar=["minor","annoying","broken","crash"],Or=["open","confirmed","working","fixed","wontfix","duplicate","closed"],ys=new Set(["fixed","wontfix","duplicate","closed"]),Ae=(e,n)=>String(e??"").replace(/\r\n?/g,`
`).replace(/[ \t]+/g," ").replace(/\n{3,}/g,`

`).trim().slice(0,n),Oe=(e,n)=>String(e??"").replace(/\s+/g," ").trim().slice(0,n),Rs=e=>{try{let n=JSON.parse(e);return n&&typeof n=="object"?n:{}}catch{return{}}};function kr(e){if(!e||e.deleted||e.channel!==Nt)return null;let n=Rs(e.body);return{id:e.id,from:e.user_id,created_at:Number(e.created_at),updated_at:Number(e.updated_at),title:Oe(n.title,100),what:Ae(n.what,2e3),steps:Ae(n.steps,1200),expected:Ae(n.expected,600),screen:Oe(n.screen,40),severity:Ar.includes(n.severity)?n.severity:"annoying",version:Oe(n.version,20),platform:Oe(n.platform,30),errors:Ae(n.errors,2e3),edited:Number(n.edited)||0}}function vr(e){if(!e||e.deleted||!String(e.channel).startsWith(zt))return null;let n=Rs(e.body);return{id:e.id,bug:e.channel.slice(zt.length),from:e.user_id,created_at:Number(e.created_at),status:Or.includes(n.status)?n.status:"",note:Ae(n.note,1500),fixedIn:Oe(n.fixedIn,20)}}function Ns(e){let n=Oe(e.title,100);if(n.length<4)throw new Error("Give the bug a short title (what went wrong).");let s=Ae(e.what,2e3);if(s.length<4)throw new Error("Say what happened.");return{title:n,what:s,steps:Ae(e.steps,1200),expected:Ae(e.expected,600),screen:Oe(e.screen,40),severity:Ar.includes(e.severity)?e.severity:"annoying",version:Oe(e.version,20),platform:Oe(e.platform,30),errors:Ae(e.errors,2e3)}}function Cn(e,n){return kr(e.get("SELECT * FROM messages WHERE id = ? AND channel = ? AND deleted = 0",[n,Nt]))}function As(e,n){let s=Cn(e,n);if(!s)throw new Error("That bug report is gone.");return s}function wl(e,n){return e.all("SELECT * FROM messages WHERE channel = ? AND deleted = 0 ORDER BY created_at, id",[zt+n]).map(vr).filter(Boolean)}function Os(e,n,s){let o="open",d="",_="",g=0,S=wl(e,n.id).map(p=>{let P=!!p.status&&(s(p.from)||p.status==="closed"&&p.from===n.from||p.status==="open"&&p.from===n.from&&o==="closed");return P&&(o=p.status,d=p.status==="fixed"?p.fixedIn:"",_=p.from,g=p.created_at),{...p,status:P?p.status:"",fixedIn:P?p.fixedIn:""}}).filter(p=>p.status||p.note);return{...n,status:o,fixedIn:d,statusBy:_,statusAt:g,done:ys.has(o),history:S,last:Math.max(n.created_at,n.edited,...S.map(p=>p.created_at))}}function Tl(e,n){return e.all("SELECT * FROM messages WHERE channel = ? AND deleted = 0 ORDER BY created_at DESC LIMIT 500",[Nt]).map(kr).filter(Boolean).map(s=>Os(e,s,n))}function gl(e,n,s){let o=Ns(s||{}),d=Date.now(),_={id:Ls.randomUUID(),channel:Nt,user_id:n,body:JSON.stringify(o),created_at:d,updated_at:d,deleted:0};return e.upsert("messages",_),Cn(e,_.id)}function bl(e,n,s){let o=As(e,n),d=Ns({...o,...s,version:o.version,platform:o.platform}),_=e.get("SELECT * FROM messages WHERE id = ?",[n]);return e.upsert("messages",{..._,body:JSON.stringify({...d,edited:Date.now()}),updated_at:Math.max(Date.now(),Number(_.updated_at)+1)}),Cn(e,n)}function Sl(e,n,s,{status:o="",note:d="",fixedIn:_=""}={}){As(e,n);let g=Or.includes(o)?o:"",S=Ae(d,1500);if(!g&&!S)throw new Error("Write a note or pick a status.");let p={status:g,note:S,fixedIn:g==="fixed"?Oe(_,20):""},P=Date.now(),D={id:Ls.randomUUID(),channel:zt+n,user_id:s,body:JSON.stringify(p),created_at:P,updated_at:P,deleted:0};return e.upsert("messages",D),vr(D)}function Il(e,n){let s=Date.now();e.run("UPDATE messages SET deleted = 1, updated_at = ? WHERE id = ? AND channel = ?",[s,n,Nt])}function Ll(e,n=s=>s){let s=[`Bug: ${e.title}`,`Status: ${e.status}${e.fixedIn?" (fixed in "+e.fixedIn+")":""} \xB7 How bad: ${e.severity}`,`Reported by ${n(e.from)} on ${new Date(e.created_at).toISOString().slice(0,16).replace("T"," ")} UTC \xB7 Dead Orbit ${e.version||"?"} \xB7 ${e.platform||"?"}${e.screen?" \xB7 screen: "+e.screen:""}`,"","What happened:",e.what];e.steps&&s.push("","Steps to make it happen:",e.steps),e.expected&&s.push("","What should happen:",e.expected),e.errors&&s.push("","Errors the app logged:",e.errors);for(let o of e.history)s.push("",`${n(o.from)}${o.status?" set it to "+o.status+(o.fixedIn?" ("+o.fixedIn+")":""):""}: ${o.note||""}`.trim());return s.join(`
`)}ks.exports={CHANNEL:Nt,UPDATES:zt,SEVERITIES:Ar,STATUSES:Or,DONE:ys,decode:kr,decodeUpdate:vr,get:Cn,list:Tl,view:Os,create:gl,update:bl,addUpdate:Sl,remove:Il,asText:Ll}});var Cr=H((lc,xs)=>{var yl="https://api.uexcorp.space/2.0",Rl={"User-Agent":"DeadOrbit trade planner",Accept:"application/json"};async function Zt(e){let n=await fetch(`${yl}/${e}`,{headers:Rl,signal:AbortSignal.timeout(45e3)});if(!n.ok)throw new Error(`UEX ${e}: HTTP ${n.status}`);let s=await n.json();if(!s||s.status!=="ok"||!Array.isArray(s.data))throw new Error(`UEX ${e}: unexpected reply`);return s.data}var Te=e=>Math.max(0,Math.round(Number(e)||0)),ke=e=>Te(e)<=1e6?Te(e):0,Cs={Galaxy:64,"A2 Hercules Starlifter":216,"600i Executive Edition":44,Hammerhead:64,"Hammerhead Best In Show Edition":64,Golem:0,MULE:1};function Qs({commodities:e,prices:n,terminals:s,vehicles:o},d=Date.now()){let _=new Set,g=new Set,S=[];for(let L of n)!L.id_commodity||!L.id_terminal||!(L.price_buy>0)&&!(L.price_sell>0)||(_.add(L.id_commodity),g.add(L.id_terminal),S.push([L.id_commodity,L.id_terminal,Te(L.price_buy),Te(L.price_buy_avg),ke(L.scu_buy),ke(L.scu_buy_avg),Te(L.price_sell),Te(L.price_sell_avg),ke(L.scu_sell),ke(L.scu_sell_avg),ke(L.scu_sell_stock),Te(L.date_modified),String(L.container_sizes||""),Te(L.status_buy),Te(L.status_sell)]));let p={};for(let L of e)_.has(L.id)&&(p[L.id]=[String(L.name||""),String(L.code||""),String(L.kind||""),(L.is_illegal?1:0)|(L.is_raw?2:0)|(L.is_buyable?4:0)|(L.is_sellable?8:0)]);let P={};for(let L of s){if(!g.has(L.id))continue;let be=L.city_name||L.moon_name||L.planet_name||L.space_station_name||L.orbit_name||"";P[L.id]=[String(L.nickname||L.name||""),String(be),String(L.star_system_name||""),String(L.faction_name||""),Te(L.max_container_size),String(L.orbit_name||"")]}let D=new Set,se=o.map(L=>({...L,scu:Object.prototype.hasOwnProperty.call(Cs,L.name)?Cs[L.name]:L.scu})).filter(L=>Number(L.scu)>0&&L.name&&!D.has(L.name)&&D.add(L.name)).map(L=>[String(L.name),Te(L.scu)]).sort((L,be)=>be[1]-L[1]||L[0].localeCompare(be[0]));return{at:d,c:p,t:P,p:S.filter(L=>p[L[0]]&&P[L[1]]),v:se}}function Ds(e){let n={};for(let s of e)s.id_terminal&&(n[s.id_terminal]=[ke(s.scu_buy_min),ke(s.scu_buy_max),ke(s.scu_sell_min),ke(s.scu_sell_max),ke(s.scu_sell_stock_avg)]);return n}async function Nl(e){let n=Math.round(Number(e));if(!(n>0))throw new Error("Unknown commodity");return{at:Date.now(),t:Ds(await Zt(`commodities_prices?id_commodity=${n}`))}}async function Al(){let[e,n,s,o]=await Promise.all([Zt("commodities"),Zt("commodities_prices_all"),Zt("terminals"),Zt("vehicles")]),d=Qs({commodities:e,prices:n,terminals:s,vehicles:o});if(d.p.length<200||Object.keys(d.t).length<20)throw new Error("UEX sent too little price data; kept the old prices");return d}xs.exports={fetchTrade:Al,fetchDetail:Nl,trim:Qs,trimDetail:Ds}});var Ms=H((cc,Us)=>{var Ol="https://exec.redline-arsenal.net/api/hangar-epoch.php";async function kl(){let e=await fetch(Ol,{headers:{"User-Agent":"DeadOrbit exec hangar timer",Accept:"application/json"},signal:AbortSignal.timeout(2e4)});if(!e.ok)throw new Error(`REDLINE timer: HTTP ${e.status}`);let n=await e.json(),s=Date.parse(n&&n.epochIso);if(!Number.isFinite(s))throw new Error("REDLINE timer: no sync time in the reply");return{epoch:s,resync:String(n&&n.lastResyncDisplay||"").slice(0,40),at:Date.now()}}Us.exports={fetchEpoch:kl}});var $s=H((uc,Ps)=>{Ps.exports=`-- Dead Orbit \u2014 internet crew sync. Run this once in your Supabase project:
-- Dashboard \u2192 SQL Editor \u2192 New query \u2192 paste everything \u2192 Run.
--
-- Security model: only signed-in accounts that have joined the crew (with the
-- invite code's secret) can read or write any data. The first account to press
-- "Create crew" in Dead Orbit sets that secret. Since 1.03 the server also checks
-- every change against the sender's rank (see "ranks" below), so a modified app
-- can't get around rank permissions. Safe to run again: it never deletes data.

-- ---------- crew membership ----------
create table if not exists crew_secret (
  id int primary key default 1 check (id = 1),
  secret text not null
);
-- When the crew code last changed (blocking someone can change it): members' apps fetch the new one.
alter table crew_secret add column if not exists changed_at timestamptz not null default now();
create table if not exists crew_members (
  uid uuid primary key references auth.users on delete cascade,
  joined_at timestamptz not null default now()
);
alter table crew_secret enable row level security;   -- no policies: unreadable through the API
alter table crew_members enable row level security;
drop policy if exists "members see members" on crew_members;
create policy "members see members" on crew_members for select to authenticated using (uid = auth.uid());

create or replace function is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where uid = auth.uid());
$$;

-- make_new = true: set the secret if the project has no crew yet (first admin).
-- Returns 'created', 'joined', 'denied', 'removed', 'blocked' or 'old'.
create or replace function claim_crew(code text, make_new boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare existing text;
begin
  if auth.uid() is null then return 'denied'; end if;
  if coalesce(length(code), 0) < 16 then return 'denied'; end if;
  if dorb_block_of(auth.uid()) is not null then return 'blocked'; end if;   -- see "blocking" below
  if dorb_old_app() then                                                    -- see "oldest version" below
    if dorb_app() is null then perform dorb_say_update(); end if;
    return 'old';
  end if;
  select secret into existing from crew_secret where id = 1;
  if existing is null then
    if not make_new then return 'denied'; end if;
    insert into crew_secret (id, secret) values (1, code);
    insert into crew_members (uid) values (auth.uid()) on conflict do nothing;
    return 'created';
  end if;
  if existing = code then
    -- a login removed for not saving an email login can't rejoin; Crew \u2192 Join makes a new one
    if to_regclass('public.crew_pruned') is not null
       and exists (select 1 from crew_pruned where uid = auth.uid()) then return 'removed'; end if;
    insert into crew_members (uid) values (auth.uid()) on conflict do nothing;
    return 'joined';
  end if;
  return 'denied';
end $$;

revoke all on function claim_crew(text, boolean) from public, anon;
grant execute on function claim_crew(text, boolean) to authenticated;
-- Gives a crew member the crew code back (e.g. the host on a fresh install).
create or replace function crew_code() returns text
language sql stable security definer set search_path = public as $$
  select case when is_crew() then (select secret from crew_secret where id = 1) end;
$$;
revoke all on function crew_code() from public, anon;
grant execute on function crew_code() to authenticated;
revoke all on function is_crew() from public, anon;
grant execute on function is_crew() to authenticated;

-- ---------- shared data ----------
create table if not exists users (
  id text primary key, name text not null, callsign text default '', role text not null default 'Recruit', perms text not null default '{}',
  created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

create table if not exists events (
  id text primary key, name text not null, starts_at bigint not null, description text default '', location text default '',
  created_by text default '', created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

create table if not exists items (
  id text primary key, event_id text not null, name text not null, category text default 'container',
  qty_needed integer not null default 1, qty_committed integer not null default 0, assigned_to text default '', notes text default '', created_by text default '',
  created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());
-- Added later (rank protection): who added the cargo.
alter table items add column if not exists created_by text default '';

create table if not exists countdown_meta (
  event_id text primary key, baseline_at bigint not null, milestones text not null default '[86400,43200,3600]',
  fired text not null default '[]', updated_at bigint not null,
  synced_at timestamptz not null default now());

create table if not exists rsvps (
  id text primary key, event_id text not null, user_id text not null, status text not null,
  ship text default '', cargo integer default 0, cargo_note text default '',
  updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());
-- Added in 1.1: the ship each person brings and the cargo they haul.
alter table rsvps add column if not exists ship text default '';
alter table rsvps add column if not exists cargo integer default 0;
alter table rsvps add column if not exists cargo_note text default '';

create table if not exists messages (
  id text primary key, channel text not null, user_id text not null, body text not null,
  created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

-- Added in 1.2: crew requests (ask for an item or ore; someone claims it).
create table if not exists requests (
  id text primary key, user_id text not null, title text not null, kind text default 'item',
  qty double precision default 0, unit text default '', location text default '', note text default '',
  event_id text default '', urgent integer default 0, status text not null default 'open',
  claimed_by text default '', claimed_at bigint default 0,
  created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

-- Added in 1.3: saved DPS Calculator builds, shared with the crew.
create table if not exists loadouts (
  id text primary key, user_id text not null, ship text not null, name text not null, note text default '',
  fit text not null default '[]', stats text not null default '{}',
  created_at bigint not null, updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

-- Added in 1.4: who is online (one row per crew member, refreshed about once a minute).
create table if not exists presence (
  user_id text primary key, status text not null default 'offline', last_seen bigint not null default 0,
  updated_at bigint not null, deleted integer not null default 0,
  synced_at timestamptz not null default now());

-- Newest edit wins (an older copy never overwrites a newer one), and the server
-- stamps every change so apps can fetch "everything since" without trusting
-- each computer's clock.
create or replace function dorb_stamp() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

-- ---------- ranks, checked by the crew server (added in 1.03) ----------
-- Every change an app sends is checked here against the sender's rank, the same rules the
-- app shows. A modified app can only change what its own profile is allowed to change;
-- anything else is dropped. Run from the SQL Editor (the project owner), nothing is limited.

-- Which crew profile each login is. A login only ever acts as its own profile.
create table if not exists crew_links (
  uid uuid primary key references auth.users on delete cascade,
  user_id text not null unique,
  linked_at timestamptz not null default now()
);
-- claim_until: a crew that already had members when this was first run gets 14 days in
-- which each member's app links its login to the profile it already uses. After that a
-- new login joins as a new Recruit. (Re-running this file does not reopen it.)
create table if not exists crew_meta (
  id int primary key default 1 check (id = 1),
  claim_until timestamptz not null
);
insert into crew_meta (id, claim_until)
  select 1, case when exists (select 1 from users where deleted = 0) then now() + interval '14 days' else now() end
  on conflict (id) do nothing;
-- A profile an Administrator reset ("Reset login"): the next login to claim it gets it.
create table if not exists crew_relink (user_id text primary key, until timestamptz not null);
-- Moving a profile from a code-only login to an email login (Save login).
create table if not exists crew_handoff (token text primary key, user_id text not null, expires timestamptz not null);
alter table crew_links enable row level security;   -- no policies: only through the functions below
alter table crew_meta enable row level security;
alter table crew_relink enable row level security;
alter table crew_handoff enable row level security;

-- ---------- saved logins (added in 1.13) ----------
-- A login made with just the invite code (no email) has 24 hours to save an email login
-- (Settings \u2192 Internet Crew Link \u2192 Save login). After that it is no longer on the crew,
-- and the next sync (anyone's) scrubs its profile from the roster. A profile no login is
-- linked to at all (e.g. added in the Crew Roster) is scrubbed 24 hours after it was made,
-- unless a General or Administrator pressed Reset login on it (that waits for the relink).
-- Members and profiles that were already there when this was first run get 24 hours from then.
alter table crew_meta add column if not exists link_rule_from timestamptz not null default now();
create table if not exists crew_pruned (uid uuid primary key, at timestamptz not null default now());
-- link_by: a deadline for one member set from the SQL Editor (e.g. to test it); null = 24 hours.
alter table crew_members add column if not exists link_by timestamptz;
create table if not exists crew_profile_link_by (user_id text primary key, link_by timestamptz not null);
alter table crew_profile_link_by enable row level security;   -- no policies: SQL Editor only
alter table crew_pruned enable row level security;   -- no policies: only through the functions below

-- When a login with no email must have saved one (null: it has an email, or is not on the crew).
create or replace function dorb_link_by(p uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce(m.link_by, greatest(m.joined_at, coalesce((select link_rule_from from crew_meta where id = 1), m.joined_at)) + interval '24 hours')
  from crew_members m
  where m.uid = p and coalesce((select nullif(btrim(u.email), '') from auth.users u where u.id = p), '') = '';
$$;

-- When a profile with no login linked is scrubbed (null: a login is linked, it is waiting
-- for a relink, or it is already removed).
create or replace function dorb_profile_by(p text) returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce((select d.link_by from crew_profile_link_by d where d.user_id = u.id),
    greatest(to_timestamp(u.created_at / 1000.0), coalesce((select link_rule_from from crew_meta where id = 1), now())) + interval '24 hours')
  from users u
  where u.id = p and u.deleted = 0
    and not exists (select 1 from crew_links l join crew_members m on m.uid = l.uid where l.user_id = u.id)
    and not exists (select 1 from crew_relink r where r.user_id = u.id and r.until > now());
$$;

-- ---------- blocking (added in 1.22) ----------
-- A General or Administrator can block someone (Crew Roster). The block covers their login,
-- its email and the devices they used, so signing in again, or joining again from the same
-- device with a new login, is refused. A blocked login reads and changes nothing on the crew.
-- Nothing is deleted: unblocking brings the same profile and rank back.
-- Which device (a random number the app makes for itself) each login was used on.
create table if not exists crew_devices (
  uid uuid not null references auth.users on delete cascade,
  device text not null,
  seen timestamptz not null default now(),
  primary key (uid, device)
);
create index if not exists crew_devices_device_idx on crew_devices (device);
create table if not exists crew_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null, name text not null default '', callsign text not null default '', role text not null default '',
  reason text not null default '', by_user text not null default '', by_name text not null default '',
  at timestamptz not null default now()
);
create table if not exists crew_block_keys (
  block uuid not null references crew_blocks on delete cascade,
  kind text not null check (kind in ('uid', 'email', 'device')),
  val text not null,
  primary key (block, kind, val)
);
create index if not exists crew_block_keys_idx on crew_block_keys (kind, val);
alter table crew_devices enable row level security;   -- no policies: only through the functions below
alter table crew_blocks enable row level security;
alter table crew_block_keys enable row level security;

-- The block that applies to a login (null: none). A device only counts for a login that is
-- not on the crew yet, so someone else on the crew who shares that computer is not affected.
create or replace function dorb_block_of(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select k.block from crew_block_keys k
  where (k.kind = 'uid' and k.val = p::text)
    or (k.kind = 'email' and k.val = (select nullif(lower(btrim(u.email)), '') from auth.users u where u.id = p))
    or (k.kind = 'device' and not exists (select 1 from crew_members m where m.uid = p)
        and k.val in (select d.device from crew_devices d where d.uid = p))
  limit 1;
$$;
revoke all on function dorb_block_of(uuid) from public, anon, authenticated;

create or replace function dorb_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where uid = p) and coalesce(dorb_link_by(p) > now(), true)
    and dorb_block_of(p) is null;
$$;

-- ---------- oldest version allowed (added in 1.23) ----------
-- Apps from 1.23 on say which version they are with every request (the x-dorb-version header).
-- A General or Administrator can set the oldest version the crew accepts: anything older
-- reads and changes nothing, and is told to update. '' accepts every version.
-- To undo it from the SQL Editor:  update crew_meta set min_version = '';
alter table crew_meta add column if not exists min_version text not null default '';

-- "1.23" as {1,23}, so 1.9 comes before 1.23. Null when it is not a version.
create or replace function dorb_ver(v text) returns int[]
language sql immutable set search_path = public as $$
  select case when v ~ '^[0-9]{1,4}([.][0-9]{1,4}){0,3}$' then string_to_array(v, '.')::int[] end;
$$;
-- Which version each member used last, and when ('' = 1.22 or older, null = not seen yet).
alter table crew_links add column if not exists app text;
alter table crew_links add column if not exists seen timestamptz;
-- The version of the app that is asking (null: 1.22 or older).
create or replace function dorb_app() returns text
language sql stable set search_path = public as $$
  select nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-dorb-version', '');
$$;
create or replace function dorb_old_app() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select min_version <> '' and coalesce(dorb_ver(dorb_app()) < dorb_ver(min_version), true) from crew_meta where id = 1), false);
$$;
-- Apps before 1.23 don't know about this rule, but they do show the server's error text.
create or replace function dorb_say_update() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  raise exception 'This version of Dead Orbit is too old for your crew. Update to % or later: github.com/Gmoney8129/dead-orbit/releases/latest', (select min_version from crew_meta where id = 1);
end $$;
revoke all on function dorb_old_app() from public, anon, authenticated;
revoke all on function dorb_say_update() from public, anon, authenticated;

create or replace function is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select dorb_member(auth.uid()) and not dorb_old_app();
$$;

-- Generals and Administrators: set the oldest version allowed ('' = any). Never newer than
-- the app they are using, so nobody can shut themselves out. Returns {ok} or {ok: false, why}.
create or replace function crew_set_min(v text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not dorb_top(dorb_me()) then return jsonb_build_object('ok', false, 'why', 'rank'); end if;
  v := btrim(coalesce(v, ''));
  if v <> '' and dorb_ver(v) is null then return jsonb_build_object('ok', false, 'why', 'version'); end if;
  if v <> '' and coalesce(dorb_ver(v) > dorb_ver(dorb_app()), true) then return jsonb_build_object('ok', false, 'why', 'newer'); end if;
  update crew_meta set min_version = v where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- Take every login that ran out of time off the crew, and scrub its profile.
create or replace function dorb_prune() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; k int := 0;
begin
  for r in select m.uid, l.user_id from crew_members m left join crew_links l on l.uid = m.uid where not dorb_member(m.uid) and dorb_block_of(m.uid) is null loop
    if r.user_id is not null then
      -- unlinked first, so this is not taken for someone pressing Remove (dorb_removed)
      delete from crew_links where uid = r.uid;
      update users set deleted = 1, updated_at = greatest(updated_at + 1, dorb_now()) where id = r.user_id and deleted = 0;
    end if;
    delete from crew_members where uid = r.uid;
    insert into crew_pruned (uid) values (r.uid) on conflict do nothing;
    n := n + 1;
  end loop;
  -- profiles no login is linked to, once their 24 hours are up
  update users set deleted = 1, updated_at = greatest(updated_at + 1, dorb_now())
    where deleted = 0 and dorb_profile_by(id) <= now();
  get diagnostics k = row_count;
  return n + k;
end $$;
revoke all on function dorb_prune() from public, anon, authenticated;

create or replace function dorb_now() returns bigint language sql volatile as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint;
$$;

-- The profile of the login making this request (null: not linked yet).
create or replace function dorb_me() returns text
language sql stable security definer set search_path = public as $$
  select l.user_id from crew_links l where l.uid = auth.uid() and dorb_member(auth.uid());
$$;

create or replace function dorb_rank(p text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when u.role in ('Recruit', 'Squad Leader', 'Captain', 'Commander', 'General', 'Administrator') then u.role
    when u.role = 'Admin' then 'Administrator'
    when u.role = 'Contributor' then 'Commander'
    else 'Recruit' end
  from users u where u.id = p and u.deleted = 0;
$$;

create or replace function dorb_level(r text) returns int language sql immutable as $$
  select case r when 'Squad Leader' then 1 when 'Captain' then 2 when 'Commander' then 3
    when 'General' then 4 when 'Administrator' then 4 else 0 end;
$$;

create or replace function dorb_top(p text) returns boolean language sql stable as $$
  select coalesce(dorb_rank(p) in ('General', 'Administrator'), false);
$$;

create or replace function dorb_json(t text) returns jsonb language plpgsql immutable as $$
begin
  return case when jsonb_typeof(t::jsonb) = 'object' then t::jsonb else '{}'::jsonb end;
exception when others then
  return '{}'::jsonb;
end $$;

-- Same as users.can() in the app: rank defaults, plus overrides a General or
-- Administrator set for one person. Generals and Administrators hold everything.
create or replace function dorb_can(p text, perm text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text; o jsonb;
begin
  r := dorb_rank(p);
  if r is null then return false; end if;
  if r in ('General', 'Administrator') then return true; end if;
  select dorb_json(perms) into o from users where id = p;
  if o ? perm then
    return (o -> perm) not in ('false'::jsonb, '0'::jsonb, 'null'::jsonb, '""'::jsonb);
  end if;
  return perm = any (case r
    when 'Recruit' then array['rsvp', 'chat', 'requests']
    when 'Squad Leader' then array['rsvp', 'chat', 'requests', 'commit']
    when 'Captain' then array['rsvp', 'chat', 'requests', 'commit', 'supplies', 'missions']
    when 'Commander' then array['rsvp', 'chat', 'requests', 'commit', 'supplies', 'missions', 'invite', 'moderate']
    else array[]::text[] end);
end $$;

-- Rank protection (users.canTouch): something a higher rank added is changed only by
-- that rank or higher.
create or replace function dorb_touch(actor text, owner text) returns boolean language sql stable as $$
  select actor is not null and (coalesce(owner, '') = '' or owner = actor or dorb_top(actor)
    or dorb_rank(owner) is null or dorb_level(dorb_rank(actor)) >= dorb_level(dorb_rank(owner)));
$$;

-- Is p the one who asked, or the one who claimed, request rid?
create or replace function dorb_in_request(rid text, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from requests q where q.id = rid and (q.user_id = p or (coalesce(q.claimed_by, '') <> '' and q.claimed_by = p)));
$$;

-- Who may read a message: private chats (dm:, rq:) only the people in them plus
-- Generals and Administrators; who acknowledged an announcement (ack:) only Generals
-- and Administrators (and each person their own).
create or replace function dorb_reads(ch text, author text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me text;
begin
  if not is_crew() then return false; end if;
  if ch not like 'dm:%' and ch not like 'rq:%' and ch not like 'ack:%' then return true; end if;
  me := dorb_me();
  if me is null then return false; end if;
  if author = me or dorb_top(me) then return true; end if;
  if ch like 'dm:%' then return me = any (string_to_array(substr(ch, 4), ':')); end if;
  if ch like 'rq:%' then return dorb_in_request(substr(ch, 4), me); end if;
  return false;
end $$;

create or replace function dorb_exists(t text, k text, v text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare x boolean;
begin
  execute format('select exists (select 1 from %I where %I = $1)', t, k) into x using v;
  return x;
end $$;

-- The check itself. Returning null drops the change (the rest of the sync goes on).
create or replace function dorb_guard() returns trigger language plpgsql set search_path = public as $$
declare
  me text; top boolean; n jsonb; o jsonb; nb jsonb; ob jsonb; k text;
  ch text; os text; ns text; mine boolean; claimer boolean; live boolean;
  fixed text[] := array['status', 'taker', 'takerShip', 'takerNote', 'winner', 'score', 'closedBy', 'at'];
  rq text[] := array['status', 'claimed_by', 'claimed_at', 'updated_at', 'deleted'];
begin
  -- The project owner (SQL Editor) and Dead Orbit's own functions are not limited.
  if current_user not in ('authenticated', 'anon') then return new; end if;
  me := dorb_me();
  if me is null then return null; end if;   -- a login not linked to a profile changes nothing
  top := dorb_top(me);
  n := to_jsonb(new) - 'synced_at';
  k := case tg_table_name when 'countdown_meta' then 'event_id' when 'presence' then 'user_id' else 'id' end;
  if tg_op = 'INSERT' then
    -- An upload of a row the server already has is checked as the edit it becomes.
    if dorb_exists(tg_table_name, k, n ->> k) then return new; end if;
  else
    o := to_jsonb(old) - 'synced_at';
    if (n - 'updated_at') = (o - 'updated_at') then return null; end if;   -- nothing changed
    if n -> 'created_at' is distinct from o -> 'created_at' then return null; end if;
  end if;

  if tg_table_name = 'users' then
    if tg_op = 'INSERT' then return case when top then new end; end if;
    if top then
      -- the crew always keeps at least one General or Administrator
      if dorb_top(old.id) and (new.deleted <> 0 or new.role not in ('General', 'Administrator'))
         and not exists (select 1 from users where id <> old.id and deleted = 0 and role in ('General', 'Administrator', 'Admin')) then
        return null;
      end if;
      return new;
    end if;
    -- your own profile: name and callsign only, once every 24 hours
    if old.id <> me or new.role is distinct from old.role or new.deleted <> old.deleted then return null; end if;
    if (dorb_json(new.perms) - '_renamedAt') <> (dorb_json(old.perms) - '_renamedAt') then return null; end if;
    if new.name is distinct from old.name or new.callsign is distinct from old.callsign then
      if coalesce(nullif(regexp_replace(dorb_json(old.perms) ->> '_renamedAt', '[^0-9]', '', 'g'), '')::numeric, 0) + 86400000 > dorb_now() + 60000 then
        return null;
      end if;
      new.perms := (dorb_json(new.perms) || jsonb_build_object('_renamedAt', dorb_now()))::text;
    else
      new.perms := old.perms;
    end if;
    return new;
  end if;

  if tg_table_name = 'events' then
    if tg_op = 'INSERT' then return case when top or (dorb_can(me, 'missions') and new.created_by = me) then new end; end if;
    if top then return new; end if;
    -- a mission is edited or scrubbed only by whoever made it (or a General / Administrator)
    return case when dorb_can(me, 'missions') and coalesce(old.created_by, '') = me and new.created_by is not distinct from old.created_by then new end;
  end if;

  if tg_table_name = 'countdown_meta' then
    if dorb_can(me, 'missions') then return new; end if;
    -- anyone's app marks an alert as sent
    return case when tg_op = 'UPDATE' and (n - 'fired' - 'updated_at') = (o - 'fired' - 'updated_at') then new end;
  end if;

  if tg_table_name = 'items' then
    if tg_op = 'INSERT' then return case when top or (dorb_can(me, 'supplies') and new.created_by = me) then new end; end if;
    if top then return new; end if;
    if new.created_by is distinct from old.created_by or new.event_id is distinct from old.event_id then return null; end if;
    if (n - 'qty_committed' - 'updated_at') = (o - 'qty_committed' - 'updated_at') and dorb_can(me, 'commit') then return new; end if;
    if dorb_can(me, 'supplies') and dorb_touch(me, old.created_by) then return new; end if;
    -- scrubbing a mission removes its cargo
    if old.deleted = 0 and new.deleted = 1 and (n - 'deleted' - 'updated_at') = (o - 'deleted' - 'updated_at')
       and dorb_can(me, 'missions') and coalesce((select e.created_by from events e where e.id = old.event_id), '') = me then
      return new;
    end if;
    return null;
  end if;

  if tg_table_name = 'rsvps' then
    if new.user_id is distinct from me or new.id <> new.event_id || ':' || me or not dorb_can(me, 'rsvp') then return null; end if;
    return new;
  end if;

  if tg_table_name = 'presence' then
    return case when new.user_id = me then new end;
  end if;

  if tg_table_name = 'loadouts' then
    if tg_op = 'INSERT' then return case when new.user_id = me then new end; end if;
    return case when new.user_id = old.user_id and (old.user_id = me or dorb_can(me, 'moderate')) then new end;
  end if;

  if tg_table_name = 'requests' then
    if tg_op = 'INSERT' then
      return case when new.user_id = me and dorb_can(me, 'requests') and new.status = 'open' and coalesce(new.claimed_by, '') = '' then new end;
    end if;
    if new.user_id <> old.user_id then return null; end if;
    mine := old.user_id = me;
    claimer := coalesce(old.claimed_by, '') <> '' and old.claimed_by = me;
    live := old.status in ('open', 'claimed');
    if new.deleted <> old.deleted then
      return case when new.deleted = 1 and (mine or dorb_can(me, 'moderate')) then new end;
    end if;
    if (n - rq) <> (o - rq) and not (live and (mine or dorb_can(me, 'moderate'))) then return null; end if;   -- editing
    if coalesce(new.claimed_by, '') <> coalesce(old.claimed_by, '') then
      if coalesce(old.claimed_by, '') = '' then   -- claiming
        if not (new.claimed_by = me and old.status = 'open' and new.status = 'claimed' and not mine and dorb_can(me, 'requests')) then return null; end if;
      elsif coalesce(new.claimed_by, '') = '' then   -- letting go, or reopening a closed one
        if not (claimer or top or (not live and new.status = 'open' and (mine or dorb_can(me, 'moderate')))) then return null; end if;
      else
        return null;
      end if;
    end if;
    if new.status <> old.status then
      if new.status = 'claimed' then
        if not (coalesce(old.claimed_by, '') = '' and new.claimed_by = me) then return null; end if;
      elsif new.status = 'done' then
        if not (live and (mine or top)) then return null; end if;
      elsif new.status = 'cancelled' then
        if not (live and (mine or dorb_can(me, 'moderate'))) then return null; end if;
      elsif new.status = 'open' then
        if old.status = 'claimed' then
          if not (coalesce(new.claimed_by, '') = '' and (claimer or top)) then return null; end if;
        elsif not (mine or dorb_can(me, 'moderate')) then
          return null;
        end if;
      else
        return null;
      end if;
    end if;
    return new;
  end if;

  if tg_table_name = 'messages' then
    ch := coalesce(new.channel, '');
    if tg_op = 'UPDATE' and (new.channel <> old.channel or new.user_id <> old.user_id) then return null; end if;

    if ch = 'duel' then   -- challenges (body is JSON)
      nb := dorb_json(new.body);
      if tg_op = 'INSERT' then
        return case when new.user_id = me and new.deleted = 0 and dorb_can(me, 'chat') and coalesce(nb ->> 'status', 'open') = 'open'
          and coalesce(nb ->> 'to', '') <> me and coalesce(nb ->> 'taker', '') = '' and coalesce(nb ->> 'winner', '') = '' then new end;
      end if;
      ob := dorb_json(old.body);
      os := coalesce(ob ->> 'status', 'open');
      ns := coalesce(nb ->> 'status', 'open');
      live := os in ('open', 'accepted');
      if new.deleted <> old.deleted then
        return case when new.deleted = 1 and ((not live and old.user_id = me) or top) then new end;
      end if;
      if old.deleted <> 0 then return null; end if;
      if os = 'open' and ns = 'open' then   -- the challenger edits it
        return case when old.user_id = me and coalesce(nb ->> 'taker', '') = '' and coalesce(nb ->> 'to', '') <> me then new end;
      end if;
      if (nb - fixed) <> (ob - fixed) then return null; end if;   -- what the challenger set stays
      if os = 'open' and ns = 'accepted' then
        return case when old.user_id <> me and coalesce(ob ->> 'to', '') in ('', me) and nb ->> 'taker' = me and dorb_can(me, 'chat') then new end;
      elsif os = 'open' and ns = 'declined' then
        return case when coalesce(ob ->> 'to', '') = me and coalesce(nb ->> 'taker', '') = '' then new end;
      elsif live and ns = 'cancelled' then
        return case when (old.user_id = me or (os = 'accepted' and ob ->> 'taker' = me) or top)
          and coalesce(nb ->> 'taker', '') = coalesce(ob ->> 'taker', '') then new end;
      elsif os in ('accepted', 'done') and ns = 'done' then
        return case when (old.user_id = me or ob ->> 'taker' = me or top) and coalesce(nb ->> 'taker', '') = coalesce(ob ->> 'taker', '')
          and coalesce(nb ->> 'winner', '') in ('', old.user_id, coalesce(ob ->> 'taker', '')) then new end;
      end if;
      return null;
    end if;

    if tg_op = 'INSERT' then
      if new.user_id is distinct from me or new.deleted <> 0 then return null; end if;
      if ch = 'announce' then return case when top then new end; end if;
      if ch like 'ack:%' then return new; end if;
      if not dorb_can(me, 'chat') then return null; end if;
      if ch like 'dm:%' then return case when me = any (string_to_array(substr(ch, 4), ':')) then new end; end if;
      if ch like 'rq:%' then return case when dorb_rank(me) = 'Administrator' or dorb_in_request(substr(ch, 4), me) then new end; end if;
      return new;
    end if;
    if new.deleted <> old.deleted then
      if new.deleted = 0 then return null; end if;
      if old.user_id = me then return new; end if;
      if ch = 'announce' or ch like 'dm:%' or ch like 'rq:%' or ch like 'ack:%' then return case when top then new end; end if;
      return case when dorb_can(me, 'moderate') then new end;
    end if;
    return case when old.user_id = me and old.deleted = 0 then new end;
  end if;

  return null;
end $$;

-- An app links its login to the profile it uses (or creates its own profile). Returns
-- {ok, id} with the profile this login is, or {ok: false, why}.
create or replace function crew_bind(profile jsonb, handoff text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me_uid uuid := auth.uid(); pid text := profile ->> 'id'; linked text; h record; nm text; r text; first boolean;
begin
  if me_uid is null or not dorb_member(me_uid) then
    return jsonb_build_object('ok', false, 'why', 'not_member');
  end if;
  select l.user_id into linked from crew_links l where l.uid = me_uid;
  if linked is not null then return jsonb_build_object('ok', true, 'id', linked); end if;
  if handoff is not null then
    delete from crew_handoff where expires < now();
    select * into h from crew_handoff where token = handoff;
    if found then
      delete from crew_handoff where token = handoff;
      delete from crew_links where user_id = h.user_id;
      insert into crew_links (uid, user_id) values (me_uid, h.user_id);
      return jsonb_build_object('ok', true, 'id', h.user_id);
    end if;
  end if;
  if coalesce(pid, '') = '' then return jsonb_build_object('ok', false, 'why', 'no_profile'); end if;
  if exists (select 1 from crew_links where user_id = pid) then return jsonb_build_object('ok', false, 'why', 'taken'); end if;
  if exists (select 1 from users where id = pid) then
    if exists (select 1 from users where id = pid and deleted <> 0) then return jsonb_build_object('ok', false, 'why', 'removed'); end if;
    if not exists (select 1 from crew_meta where claim_until > now())
       and not exists (select 1 from crew_relink where user_id = pid and until > now()) then
      return jsonb_build_object('ok', false, 'why', 'closed');
    end if;
    delete from crew_relink where user_id = pid;
    insert into crew_links (uid, user_id) values (me_uid, pid);
    return jsonb_build_object('ok', true, 'id', pid);
  end if;
  -- A new profile joins as a Recruit; only the very first one (whoever set up the crew) keeps its rank.
  nm := left(btrim(coalesce(profile ->> 'name', '')), 60);
  if nm = '' then return jsonb_build_object('ok', false, 'why', 'no_name'); end if;
  first := not exists (select 1 from crew_links);
  r := coalesce(profile ->> 'role', '');
  if not first or r not in ('Recruit', 'Squad Leader', 'Captain', 'Commander', 'General', 'Administrator') then r := 'Recruit'; end if;
  insert into users (id, name, callsign, role, perms, created_at, updated_at, deleted)
  values (pid, nm, left(btrim(coalesce(profile ->> 'callsign', '')), 16), r,
    case when first then coalesce(profile ->> 'perms', '{}') else '{}' end,
    coalesce(nullif(regexp_replace(profile ->> 'created_at', '[^0-9]', '', 'g'), '')::bigint, dorb_now()),
    coalesce(nullif(regexp_replace(profile ->> 'updated_at', '[^0-9]', '', 'g'), '')::bigint, dorb_now()), 0);
  insert into crew_links (uid, user_id) values (me_uid, pid);
  return jsonb_build_object('ok', true, 'id', pid, 'role', r);
end $$;

-- A one-time token (10 minutes) that moves this login's profile to another login.
create or replace function crew_handoff_token() returns text
language plpgsql security definer set search_path = public as $$
declare me text := dorb_me(); t text;
begin
  if me is null then return null; end if;
  t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into crew_handoff (token, user_id, expires) values (t, me, now() + interval '10 minutes');
  return t;
end $$;

-- What the app asks to know the server checks ranks, and which profile it is.
-- Every app asks before each sync, so it also clears out logins that ran out of time.
-- linkBy: when this login (no email) must have saved an email login, in ms; removed: it was taken off.
-- blocked: {reason, at} for a blocked login; codeAt: when the crew code last changed (members only).
-- member: on the crew at all; min: the oldest app version allowed ('' = any).
drop function if exists crew_whoami();
create or replace function crew_whoami() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare lb timestamptz; b uuid := dorb_block_of(auth.uid());
begin
  if dorb_old_app() and dorb_app() is null then perform dorb_say_update(); end if;
  perform dorb_prune();
  update crew_links set app = coalesce(dorb_app(), ''), seen = now()
    where uid = auth.uid() and (app is distinct from coalesce(dorb_app(), '') or seen is null or seen < now() - interval '30 minutes');
  lb := dorb_link_by(auth.uid());
  return jsonb_build_object('rules', 7, 'member', dorb_member(auth.uid()),
    'min', coalesce((select min_version from crew_meta where id = 1), ''), 'me', dorb_me(), 'claimOpen', exists (select 1 from crew_meta where claim_until > now()),
    'linkBy', case when lb is null then null else (extract(epoch from lb) * 1000)::bigint end,
    'removed', exists (select 1 from crew_pruned where uid = auth.uid()),
    'blocked', dorb_block_info(b),
    'codeAt', case when is_crew() then (select (extract(epoch from changed_at) * 1000)::bigint from crew_secret where id = 1) end);
end $$;

-- What a blocked person is told: why and when, not who pressed it.
create or replace function dorb_block_info(b uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('reason', reason, 'at', (extract(epoch from at) * 1000)::bigint) from crew_blocks where id = b;
$$;
revoke all on function dorb_block_info(uuid) from public, anon, authenticated;

-- An app says which device it is on (before joining, and once per login). Returns the block
-- that applies, if any. At most 20 devices are kept per login.
create or replace function crew_device(d text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me_uid uuid := auth.uid();
begin
  if me_uid is null then return null; end if;
  d := left(btrim(coalesce(d, '')), 64);
  if length(d) >= 16 then
    insert into crew_devices (uid, device) values (me_uid, d) on conflict (uid, device) do update set seen = now();
    delete from crew_devices where uid = me_uid and device in
      (select x.device from crew_devices x where x.uid = me_uid order by x.seen desc, x.device offset 20);
  end if;
  return dorb_block_info(dorb_block_of(me_uid));
end $$;

-- Generals and Administrators: block someone. Only an Administrator can block a General or
-- an Administrator, and nobody can block themselves. new_code also changes the crew code, so
-- an invite code the person kept stops working. Returns {ok, id} or {ok: false, why}.
create or replace function crew_block(p text, reason text default '', new_code boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := dorb_me(); u record; target uuid; b uuid;
begin
  if not dorb_top(me) then return jsonb_build_object('ok', false, 'why', 'rank'); end if;
  if p = me then return jsonb_build_object('ok', false, 'why', 'self'); end if;
  select * into u from users where id = p and deleted = 0;
  if not found then return jsonb_build_object('ok', false, 'why', 'missing'); end if;
  if dorb_top(p) and dorb_rank(me) <> 'Administrator' then return jsonb_build_object('ok', false, 'why', 'higher'); end if;
  select l.uid into target from crew_links l where l.user_id = p;
  if target is null then return jsonb_build_object('ok', false, 'why', 'no_login'); end if;

  insert into crew_blocks (user_id, name, callsign, role, reason, by_user, by_name)
    values (p, u.name, coalesce(u.callsign, ''), dorb_rank(p), left(btrim(coalesce(crew_block.reason, '')), 200), me,
      coalesce((select name from users where id = me), ''))
    returning id into b;
  insert into crew_block_keys (block, kind, val) values (b, 'uid', target::text);
  insert into crew_block_keys (block, kind, val)
    select b, 'email', lower(btrim(a.email)) from auth.users a where a.id = target and nullif(btrim(a.email), '') is not null;
  -- not a computer a General or Administrator uses too
  insert into crew_block_keys (block, kind, val)
    select b, 'device', d.device from crew_devices d where d.uid = target
      and not exists (select 1 from crew_devices x join crew_links l on l.uid = x.uid
        where x.device = d.device and x.uid <> target and dorb_top(l.user_id));

  -- off the roster, their cargo jobs and claimed requests free again
  update users set deleted = 1, updated_at = greatest(updated_at + 1, dorb_now()) where id = p;
  update items set assigned_to = '', updated_at = greatest(updated_at + 1, dorb_now()) where assigned_to = p;
  update requests set status = 'open', claimed_by = '', claimed_at = 0, updated_at = greatest(updated_at + 1, dorb_now())
    where claimed_by = p and status = 'claimed';
  delete from crew_relink where user_id = p;
  delete from crew_handoff where user_id = p;
  if new_code then
    update crew_secret set secret = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), changed_at = clock_timestamp() where id = 1;
  end if;
  return jsonb_build_object('ok', true, 'id', b);
end $$;

-- Lift a block: the profile comes back with the rank it had. A login without an email gets
-- a fresh 24 hours to save one. Run from the SQL Editor to undo every block:
--   select dorb_unblock(id) from crew_blocks;
create or replace function dorb_unblock(b uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from crew_blocks where id = b;
  if not found then return false; end if;
  update crew_members m set link_by = now() + interval '24 hours'
    from crew_links l where l.user_id = r.user_id and m.uid = l.uid and dorb_link_by(m.uid) < now() + interval '24 hours';
  delete from crew_blocks where id = b;
  if not exists (select 1 from crew_blocks where user_id = r.user_id) then
    update users set deleted = 0, updated_at = greatest(updated_at + 1, dorb_now()) where id = r.user_id and deleted <> 0;
  end if;
  return true;
end $$;
revoke all on function dorb_unblock(uuid) from public, anon, authenticated;

create or replace function crew_unblock(b uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not dorb_top(dorb_me()) then return false; end if;
  return dorb_unblock(b);
end $$;

-- Generals and Administrators: who is blocked, newest first.
create or replace function crew_blocked() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'user_id', user_id, 'name', name, 'callsign', callsign, 'role', role,
    'reason', reason, 'by', by_name, 'at', (extract(epoch from at) * 1000)::bigint) order by at desc), '[]'::jsonb)
  from crew_blocks where dorb_top(dorb_me());
$$;

-- Generals and Administrators: which profiles have a login linked.
create or replace function crew_linked() returns setof text
language sql stable security definer set search_path = public as $$
  select user_id from crew_links where dorb_top(dorb_me());
$$;

-- Generals and Administrators: who uses which version, and who has an email login saved, to
-- see who would be shut out before setting the oldest version.
create or replace function crew_versions() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.user_id, 'app', l.app,
      'seen', (extract(epoch from l.seen) * 1000)::bigint,
      'email', coalesce((select nullif(btrim(u.email), '') from auth.users u where u.id = l.uid), '') <> '')), '[]'::jsonb)
  from crew_links l where dorb_top(dorb_me());
$$;

-- ---------- Remove (Crew Roster) also ends the login (added in 1.24) ----------
-- A profile taken off the roster takes its login off the crew: it reads and changes nothing
-- any more. The crew code changes too, because every member's device keeps it; everyone else's
-- app fetches the new one by itself. Not for a blocked profile: its login comes back on Unblock.
-- uid: the login a profile had when someone pressed Reset login, so Remove still finds it.
alter table crew_relink add column if not exists uid uuid;
create or replace function dorb_removed() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if exists (select 1 from crew_blocks where user_id = new.id) then return null; end if;
  delete from crew_members m where m.uid in (select l.uid from crew_links l where l.user_id = new.id)
    or (m.uid in (select r.uid from crew_relink r where r.user_id = new.id) and not exists (select 1 from crew_links l where l.uid = m.uid));
  get diagnostics n = row_count;
  delete from crew_links where user_id = new.id;
  delete from crew_relink where user_id = new.id;
  if n > 0 then
    update crew_secret set secret = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), changed_at = clock_timestamp() where id = 1;
  end if;
  return null;
end $$;
revoke all on function dorb_removed() from public, anon, authenticated;
drop trigger if exists dorb_removed on users;
create trigger dorb_removed after update on users for each row
  when (old.deleted = 0 and new.deleted <> 0) execute function dorb_removed();
-- People removed before this was here: their logins go now.
delete from crew_members m using crew_links l, users u
  where l.uid = m.uid and u.id = l.user_id and u.deleted <> 0 and not exists (select 1 from crew_blocks b where b.user_id = u.id);
delete from crew_links l using users u
  where u.id = l.user_id and u.deleted <> 0 and not exists (select 1 from crew_blocks b where b.user_id = u.id);

-- Generals and Administrators: free a profile so the right person's app can link it again.
create or replace function crew_unlink(p text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me text := dorb_me();
begin
  if not dorb_top(me) or p = me then return false; end if;
  insert into crew_relink (user_id, until, uid) values (p, now() + interval '7 days', (select uid from crew_links where user_id = p))
    on conflict (user_id) do update set until = excluded.until, uid = coalesce(excluded.uid, crew_relink.uid);
  delete from crew_links where user_id = p;
  return true;
end $$;

-- Only from the SQL Editor: link a login to a profile (the app adds this line, with the
-- host's own login, when a General or Administrator copies the setup SQL).
create or replace function dorb_link_owner(p_uid uuid, p_user text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform dorb_unblock(k.block) from crew_block_keys k where k.kind = 'uid' and k.val = p_uid::text;
  insert into crew_members (uid) values (p_uid) on conflict do nothing;
  delete from crew_links where uid = p_uid or user_id = p_user;
  insert into crew_links (uid, user_id) values (p_uid, p_user);
  return 'linked';
end $$;

-- ---------- reset password (added in 1.32) ----------
-- Someone who forgot their password asks a General or Administrator, who presses Reset password
-- on their card (Crew Roster) and passes on the one-time code it shows. On the sign-in screen
-- (Forgot your password?) they enter their email, the code and a new password. A code works
-- once, for 24 hours, and only with that person's own email; 5 wrong tries use it up. The new
-- password signs out their other devices. (Supabase sends no email for this: a crew project
-- usually has no mail server set up, so Dead Orbit does it itself.)
-- The crew's owner can also reset any login in Supabase: Authentication \u2192 Users.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create table if not exists crew_resets (
  uid uuid primary key references auth.users on delete cascade,
  user_id text not null,
  code_hash text not null,
  tries int not null default 0,
  by_user text not null default '',
  expires timestamptz not null
);
alter table crew_resets enable row level security;   -- no policies: only through the functions below

-- Generals and Administrators: a reset code for someone's login. Only an Administrator can reset
-- a General's or an Administrator's, and nobody their own (Settings \u2192 Change password does that).
-- Returns {ok, code, expires, email} (email partly hidden) or {ok: false, why}.
create or replace function crew_reset_code(p text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := dorb_me(); target uuid; em text; c text := ''; a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if not dorb_top(me) then return jsonb_build_object('ok', false, 'why', 'rank'); end if;
  if p = me then return jsonb_build_object('ok', false, 'why', 'self'); end if;
  if not exists (select 1 from users where id = p and deleted = 0) then return jsonb_build_object('ok', false, 'why', 'missing'); end if;
  if dorb_top(p) and dorb_rank(me) <> 'Administrator' then return jsonb_build_object('ok', false, 'why', 'higher'); end if;
  select l.uid into target from crew_links l where l.user_id = p and dorb_member(l.uid);
  if target is null then return jsonb_build_object('ok', false, 'why', 'no_login'); end if;
  select nullif(lower(btrim(u.email)), '') into em from auth.users u where u.id = target;
  if em is null then return jsonb_build_object('ok', false, 'why', 'no_email'); end if;
  for i in 1..8 loop c := c || substr(a, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1); end loop;
  insert into crew_resets (uid, user_id, code_hash, tries, by_user, expires)
    values (target, p, encode(sha256(convert_to(c, 'UTF8')), 'hex'), 0, me, now() + interval '24 hours')
    on conflict (uid) do update set user_id = excluded.user_id, code_hash = excluded.code_hash, tries = 0,
      by_user = excluded.by_user, expires = excluded.expires;
  return jsonb_build_object('ok', true, 'code', substr(c, 1, 4) || '-' || substr(c, 5, 4),
    'expires', (extract(epoch from now() + interval '24 hours') * 1000)::bigint,
    'email', left(em, 1) || repeat('\u2022', greatest(length(split_part(em, '@', 1)) - 1, 2)) || '@' || split_part(em, '@', 2));
end $$;

-- Anyone (not signed in): set a new password with a reset code. Returns {ok} or {ok: false, why}:
-- short (under 6 characters), bad (wrong email or code, or it ran out), used (5 wrong tries).
create or replace function crew_reset_password(email text, code text, password text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare target uuid; r record; c text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if length(coalesce(password, '')) < 6 then return jsonb_build_object('ok', false, 'why', 'short'); end if;
  delete from crew_resets where expires < now();
  select u.id into target from auth.users u where lower(btrim(u.email)) = lower(btrim(coalesce(crew_reset_password.email, ''))) limit 1;
  if target is null then return jsonb_build_object('ok', false, 'why', 'bad'); end if;
  select * into r from crew_resets where uid = target;
  if not found then return jsonb_build_object('ok', false, 'why', 'bad'); end if;
  if r.code_hash <> encode(sha256(convert_to(c, 'UTF8')), 'hex') then
    if r.tries >= 4 then
      delete from crew_resets where uid = target;
      return jsonb_build_object('ok', false, 'why', 'used');
    end if;
    update crew_resets set tries = tries + 1 where uid = target;
    return jsonb_build_object('ok', false, 'why', 'bad');
  end if;
  delete from crew_resets where uid = target;
  -- Still that profile's login, on the crew and not blocked.
  if not exists (select 1 from crew_links l where l.uid = target and l.user_id = r.user_id) or not dorb_member(target) then
    return jsonb_build_object('ok', false, 'why', 'bad');
  end if;
  update auth.users set encrypted_password = crypt(password, gen_salt('bf', 10)), updated_at = now() where id = target;
  begin
    delete from auth.sessions where user_id = target;   -- other devices sign out
  exception when others then null;
  end;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function crew_bind(jsonb, text) from public, anon;
revoke all on function crew_handoff_token() from public, anon;
revoke all on function crew_whoami() from public, anon;
revoke all on function crew_linked() from public, anon;
revoke all on function crew_unlink(text) from public, anon;
revoke all on function dorb_link_owner(uuid, text) from public, anon, authenticated;
revoke all on function crew_device(text) from public, anon;
revoke all on function crew_block(text, text, boolean) from public, anon;
revoke all on function crew_unblock(uuid) from public, anon;
revoke all on function crew_blocked() from public, anon;
revoke all on function crew_set_min(text) from public, anon;
revoke all on function crew_versions() from public, anon;
revoke all on function crew_reset_code(text) from public, anon;
revoke all on function crew_reset_password(text, text, text) from public;
grant execute on function crew_bind(jsonb, text) to authenticated;
grant execute on function crew_handoff_token() to authenticated;
grant execute on function crew_whoami() to authenticated;
grant execute on function crew_linked() to authenticated;
grant execute on function crew_unlink(text) to authenticated;
grant execute on function crew_device(text) to authenticated;
grant execute on function crew_block(text, text, boolean) to authenticated;
grant execute on function crew_unblock(uuid) to authenticated;
grant execute on function crew_blocked() to authenticated;
grant execute on function crew_set_min(text) to authenticated;
grant execute on function crew_versions() to authenticated;
grant execute on function crew_reset_code(text) to authenticated;
grant execute on function crew_reset_password(text, text, text) to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['users', 'events', 'items', 'countdown_meta', 'rsvps', 'messages', 'requests', 'loadouts', 'presence'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "crew only" on %I', t);
    execute format('drop policy if exists "crew reads" on %I', t);
    execute format('drop policy if exists "crew adds" on %I', t);
    execute format('drop policy if exists "crew edits" on %I', t);
    if t = 'messages' then
      execute 'create policy "crew reads" on messages for select to authenticated using (dorb_reads(channel, user_id))';
    else
      execute format('create policy "crew reads" on %I for select to authenticated using (is_crew())', t);
    end if;
    execute format('create policy "crew adds" on %I for insert to authenticated with check (is_crew())', t);
    execute format('create policy "crew edits" on %I for update to authenticated using (is_crew()) with check (is_crew())', t);
    -- Ranks first (dorb_guard), then the newest-edit-wins stamp (dorb_stamp).
    execute format('drop trigger if exists dorb_guard on %I', t);
    execute format('create trigger dorb_guard before insert or update on %I for each row execute function dorb_guard()', t);
    execute format('drop trigger if exists dorb_stamp on %I', t);
    execute format('create trigger dorb_stamp before insert or update on %I for each row execute function dorb_stamp()', t);
    execute format('create index if not exists %I on %I (synced_at)', t || '_synced_idx', t);
    -- Newer Supabase projects no longer grant table access to app users by
    -- default; row-level security above still limits it to the crew.
    execute format('grant select, insert, update on table %I to authenticated', t);
  end loop;
end $$;
`});var Bs=H((dc,qs)=>{var ve=Mi(),$e=Bi(),N=sr(),kt=_r(),Qn=Xi(),ee=zi(),ie=ss(),en=br(),At=hs(),Ot=ps(),ae=Is(),te=vs(),{parseInvite:Fs}=ur(),Qr=["Control+Shift+Space","Alt+Shift+Space","Control+Shift+H","Alt+Shift+D","Control+Shift+F1","Capslock","Shift+Capslock"],Dr={theme:"Dark",sound:!0,motion:!0,shipCursor:!0,clock24:!1,notifications:{enabled:!0,desktop:!0,milestones:kt.DEFAULT_MILESTONES}},vl={rsvp:"Recruit",chat:"Recruit",requests:"Recruit",commit:"Squad Leader",supplies:"Captain",missions:"Captain",invite:"Commander",moderate:"Commander",sync:"General",ranks:"General or Administrator"};function Cl({db:e,getCloud:n,getLan:s,host:o,log:d=()=>{}}){let _=()=>n(),g=()=>s?s():null;function S(){let r=e.getSetting("prefs",{});return N.DONOR_THEMES.includes(r.theme)&&!(p()||{}).rainbow&&(r.theme="Dark"),{...Dr,...r,notifications:{...Dr.notifications,...r.notifications||{}}}}let p=()=>N.current(e);function P(){let r=e.getSetting("console_owner"),u=r&&N.get(e,r),l=p();return!u||l&&l.id===u.id?null:{id:u.id,name:u.name,role:u.role}}function D(r){let u=p();if(!N.can(u,r)){let l=r==="ranks"?"Only a General or Administrator can do that.":`You need the "${N.PERMISSIONS[r]||r}" permission (normally ${vl[r]} and up). A General or Administrator can grant it.`;throw new Error(`${u?u.role:"Unknown"}: ${l}`)}return u}function se(r,u=p()){if(!r||!u)return null;let l=N.get(e,r);return l&&!N.canTouch(u,l)?{name:l.name,role:l.role}:null}function L(r,u=p()){if(!u||N.isTop(u)||r&&r===u.id)return null;let l=r&&N.get(e,r);return l?{name:l.name,role:l.role}:{name:"someone else",role:""}}function be(r){let u=L(r);if(u)throw new Error(`This mission was made by ${u.name}. Only ${u.name==="someone else"?"its maker":u.name}, a General or an Administrator can change or scrub it.`)}function ht(r,u){let l=se(r);if(l)throw new Error(`${u} was added by ${l.name} (${l.role}). Only a ${l.role} or higher can change it.`)}function _e(r,u){if(!r)return!1;let l=ee.parse(u);if(l.kind==="dm")return l.ids.includes(r.id);if(l.kind==="rq"){let h=ie.get(e,l.id);return!!h&&(h.user_id===r.id||!!h.claimed_by&&h.claimed_by===r.id)}return l.kind!=="bad"}function he(r,u){let l=ee.parse(u);return!r||l.kind==="bad"?!1:l.kind==="dm"||l.kind==="rq"?_e(r,u)||N.isTop(r):l.kind==="ack"?N.isTop(r):!0}function Fe(r){let u=p();if(!u)throw new Error("Pick who is using this console first.");let l=ee.parse(r);if(l.kind==="announce"){if(!N.isTop(u))throw new Error("Only a General or Administrator can post an announcement.");return u}if(l.kind==="ack")return u;if(l.kind==="duel")throw new Error("Use the Challenges tab for that.");if(l.kind==="bug"||l.kind==="bugup")throw new Error("Use the Bug Reports tab for that.");if(D("chat"),l.kind==="rq"&&!_e(u,r)&&u.role==="Administrator")return u;if((l.kind==="dm"||l.kind==="rq")&&!_e(u,r))throw new Error(l.kind==="rq"?"Only the person who asked, the person who claimed it and Administrators can write in this chat.":"You can only write in your own private chats.");return u}let Ce=r=>/^(dm|rq):/.test(r);function Ze(){let r=p(),u=e.getSetting("seen",{}),l={},h=new Map;for(let T of e.all("SELECT channel, created_at FROM messages WHERE deleted = 0 AND user_id != ? AND channel NOT LIKE 'ack:%' AND channel != 'announce' AND channel != 'duel' AND channel != 'bug' AND channel NOT LIKE 'bugup:%'",[r?r.id:""]))Ce(T.channel)&&(h.has(T.channel)||h.set(T.channel,_e(r,T.channel)),!h.get(T.channel))||T.created_at>(u[T.channel]||0)&&(l[T.channel]=(l[T.channel]||0)+1);return l}function qe(r,u={}){let l=p(),h=ee.parse(r),T=C=>(N.get(e,C)||{}).name||"Former crew",b="",A="",k=[];if(h.kind==="dm"){k=h.ids;let C=h.ids.find(z=>z!==(l&&l.id))||h.ids[0];b=_e(l,r)?T(C):`${T(h.ids[0])} \u2194 ${T(h.ids[1])}`,A="Direct message"}else if(h.kind==="rq"){let C=ie.get(e,h.id);k=C?[C.user_id,C.claimed_by].filter(Boolean):[],b=C?C.title:"Request (deleted)",A=C?`Request \xB7 ${T(C.user_id)}${C.claimed_by?" \u2194 "+T(C.claimed_by):" \xB7 not claimed"}`:"Request"}return{channel:r,kind:h.kind,title:b,sub:A,people:k,mine:_e(l,r),...u}}function Dn(){let r=p();if(!r)return[];let u=N.isTop(r),l=[];for(let h of ee.privateChannels(e))!_e(r,h.channel)&&!u||!ee.channelOk(e,h.channel)&&!u||l.push(qe(h.channel,{at:h.at,n:h.n}));return l}function ft(r,u){let l=N.get(e,r.user_id);return{id:r.id,body:r.body,at:r.created_at,from:l?l.name:"Former crew",role:l?l.role:"",user_id:r.user_id,acked:u||[]}}function et(){let r=p();if(!r)return[];let u=ee.acks(e);return e.all("SELECT * FROM messages WHERE channel = 'announce' AND deleted = 0 AND user_id != ? AND created_at > ? ORDER BY created_at",[r.id,Date.now()-14*864e5]).filter(l=>!(u[l.id]||[]).includes(r.id)).map(l=>ft(l))}function mt(){let r=p(),u=e.getSetting("seen_requests",0),l=e.get("SELECT COUNT(*) AS n FROM requests WHERE deleted = 0 AND status = 'open' AND user_id != ? AND created_at > ?",[r?r.id:"",u]);return l?l.n:0}function Ee(r){let u=p(),l=u?u.id:"",h=N.can(u,"moderate"),T=r.event_id?ve.get(e,r.event_id):null,b=r.user_id===l,A=!!r.claimed_by&&r.claimed_by===l,k=N.isTop(u),C=r.status==="open"||r.status==="claimed";return{...r,urgent:!!r.urgent,from:(N.get(e,r.user_id)||{}).name||"Crew member",claimer:r.claimed_by?(N.get(e,r.claimed_by)||{}).name||"Crew member":"",mission:T?T.name:"",mine:b,claimedByMe:A,can:{claim:C&&!b&&r.status==="open"&&N.can(u,"requests"),unclaim:r.status==="claimed"&&(A||k),done:C&&(b||k),chat:!!r.claimed_by&&(b||A),viewChat:!!r.claimed_by&&!b&&!A&&k,reopen:!C&&(b||h),edit:C&&(b||h),cancel:C&&(b||h),remove:b||h}}}let Y=r=>r?(N.get(e,r)||{}).name||"Former crew":"";function Se(r){let u=p(),l=u?u.id:"",h=N.isTop(u),T=r.from===l,b=!!r.to&&r.to===l,A=T||!!r.taker&&r.taker===l,k=r.status==="open"||r.status==="accepted";return{...r,fromName:Y(r.from),toName:Y(r.to),takerName:Y(r.taker),winnerName:Y(r.winner),closedByName:Y(r.closedBy),mine:T,forMe:b,fighter:A,can:{accept:r.status==="open"&&!T&&(!r.to||b)&&N.can(u,"chat"),decline:r.status==="open"&&b,edit:r.status==="open"&&T,cancel:k&&(T||r.status==="accepted"&&A||h),result:(r.status==="accepted"||r.status==="done")&&(A||h),remove:!k&&T||h,message:!!u&&(T?!!(r.taker||r.to):!0)}}}function Qe(r,u){let l=ae.get(e,r);if(!l)throw new Error("That challenge is gone.");let h=Se(l);if(!h.can[u])throw new Error({accept:l.status!=="open"?"That challenge is no longer open.":h.mine?"You can\u2019t accept your own challenge.":l.to?`This challenge is for ${h.toName}.`:'You need the "Send messages in Comms" permission.',decline:l.to?`Only ${h.toName} can decline it.`:"Anyone can take an open challenge; only the challenger can call it off.",edit:"Only the challenger can change an open challenge.",cancel:"Only the two fighters (or a General or Administrator) can call it off.",result:"Only the two fighters (or a General or Administrator) can record who won.",remove:"Only the challenger (once it\u2019s over) or a General or Administrator can delete it."}[u]||"You can\u2019t do that.");return l}function W(){let r=ae.record(e),u=Object.entries(r).map(([l,h])=>({id:l,name:Y(l),...h})).filter(l=>N.get(e,l.id));return u.sort((l,h)=>h.w-l.w||l.l-h.l||l.name.localeCompare(h.name)),u}function rn(r,u){let l=p(),h=ae.decode(r);if(!l||!h)return;let T=u?ae.decode(u):null,b=h.mode==="fps"?"PvP fight":"ship battle",A=`${h.ship?h.ship+" \xB7 ":""}${h.location}`,k=null;if(T)T.status!==h.status&&(h.status==="accepted"&&h.from===l.id&&h.taker!==l.id?k={title:`${Y(h.taker)} accepted your challenge`,body:`${h.takerShip?"Bringing "+h.takerShip+" \xB7 ":""}${h.location}`}:h.status==="declined"&&h.from===l.id?k={title:`${Y(h.closedBy)} declined your challenge`,body:`${b} \xB7 ${h.location}`}:h.status==="cancelled"&&h.closedBy!==l.id&&(h.taker===l.id||h.to===l.id||h.from===l.id)?k={title:`${Y(h.closedBy)} called off the ${b}`,body:h.location}:h.status==="done"&&h.closedBy!==l.id&&(h.from===l.id||h.taker===l.id)&&(k={title:h.winner?h.winner===l.id?"You won the "+b:`${Y(h.winner)} won the ${b}`:`The ${b} was a draw`,body:`${h.score?h.score+" \xB7 ":""}${h.location}`}));else{if(h.from===l.id||Date.now()-Number(r.created_at)>10*6e4)return;h.to===l.id?k={title:`${Y(h.from)} challenged you to a ${b}`,body:A}:h.to||(k={title:`Open challenge from ${Y(h.from)}: ${b}`,body:A})}if(!k)return;o.send("challenge",{id:h.id,...k});let C=S();C.notifications.enabled&&C.notifications.desktop&&!o.isFocused()&&o.notify(k.title,k.body,{silent:!C.sound,open:{view:"challenges"}})}let Be=r=>!!r&&N.isTop(N.get(e,r)),tt={open:"Open",confirmed:"Confirmed",working:"Being worked on",fixed:"Fixed",wontfix:"Won\u2019t fix",duplicate:"Duplicate",closed:"Closed"};function J(r){let u=p(),l=u?u.id:"",h=N.isTop(u),T=!!l&&r.from===l;return{...r,fromName:Y(r.from),statusByName:Y(r.statusBy),mine:T,history:r.history.map(b=>({...b,fromName:Y(b.from),top:Be(b.from)})),can:{edit:T&&!r.done,status:h,note:(T||h)&&N.can(u,"chat"),close:T&&!r.done,reopen:T&&r.status==="closed",remove:T||h}}}function pe(r){let u=te.get(e,r);if(!u)throw new Error("That bug report is gone.");return J(te.view(e,u,Be))}function De(r,u){let l=pe(r);if(!l.can[u])throw new Error({edit:l.done?"This report is closed; add a note instead.":"Only the person who reported it can change it.",status:"Only a General or Administrator can set the status.",note:"Only the person who reported it, a General or an Administrator can add notes.",close:"Only the person who reported it can close it.",reopen:"Only the person who closed it can reopen it.",remove:"Only the person who reported it, a General or an Administrator can delete it."}[u]||"You can\u2019t do that.");return l}function j(r,u){let l=p();if(!l||u||r.user_id===l.id||Date.now()-Number(r.created_at)>10*6e4)return;let h=null,T=r.id;if(r.channel===te.CHANNEL){let A=te.decode(r);A&&N.isTop(l)&&(h={title:`Bug report from ${Y(A.from)}`,body:`${A.title}${A.screen?" \xB7 "+A.screen:""}`})}else{let A=te.decodeUpdate(r),k=A&&te.get(e,A.bug);if(!k)return;T=k.id;let C=A.status&&Be(A.from)?tt[A.status]+(A.fixedIn?" in "+A.fixedIn:""):"";k.from===l.id?h={title:C?`Your bug report: ${C}`:`${Y(A.from)} replied to your bug report`,body:`${k.title}${A.note?" \xB7 "+A.note.slice(0,120):""}`}:N.isTop(l)&&A.from===k.from&&(h={title:`${Y(A.from)} added to a bug report`,body:`${k.title}${A.note?" \xB7 "+A.note.slice(0,120):""}`})}if(!h)return;o.send("bug",{id:T,...h});let b=S();b.notifications.enabled&&b.notifications.desktop&&!o.isFocused()&&o.notify(h.title,h.body,{silent:!b.sound,open:{view:"bugs"}})}function nt(r){let u=p(),l=!!u&&r.user_id===u.id,h=[],T={};try{h=JSON.parse(r.fit||"[]")}catch{}try{T=JSON.parse(r.stats||"{}")}catch{}return{...r,fit:h,stats:T,by:(N.get(e,r.user_id)||{}).name||"Crew member",mine:l,canEdit:l||N.can(u,"moderate")}}function je(r){let u=e.getSetting("fleet",{})||{};if(Array.isArray(u[r.id]))return At.clean(u[r.id]);let l=(e.getSetting("hangar",{})||{})[r.id]||{};return rt(r,At.addMissing([],l.ships))}function rt(r,u){let l=e.getSetting("fleet",{})||{};return l[r.id]=At.clean(u),e.setSetting("fleet",l),l[r.id]}function it(r){let u=en.get(e,r);if(!u)throw new Error("That build is gone.");if(!nt(u).canEdit)throw new Error("Only the person who saved this build (or a Commander and up) can change it.");return u}function xe(r,u){let l=ie.get(e,r);if(!l)throw new Error("That request is gone.");let h=Ee(l);if(!h.can[u]){let T={claim:l.user_id===(p()||{}).id?"You can\u2019t claim your own request.":l.status==="claimed"?`${h.claimer} already claimed it.`:"This request is closed.",edit:"Only the person who asked (or a Commander and up) can change it.",unclaim:`Only ${h.claimer||"the person who claimed it"} (or a General or Administrator) can drop this claim.`,done:"Only the person who asked (or a General or Administrator) can mark it complete."}[u]||"Only the person who asked, whoever claimed it, or a Commander and up can do that.";throw new Error(T)}return l}function le(r){let u=Qn.forEvent(e,r),l=p(),h=l&&u.list.find(T=>T.user_id===l.id)||{};return{...u,mine:h.status||null,myShip:h.ship||"",myCargo:!!h.cargo,myCargoNote:h.cargo_note||""}}async function ce(r,u){let l=await r.checkRules().catch(()=>null);if(!l)return;let h=p(),T=l.me?{ok:!0,id:l.me}:h?await r.bind(h):{ok:!1};if(T.ok&&h&&T.id!==h.id)N.get(e,T.id)||await r.pull().catch(()=>{}),N.get(e,T.id)&&(N.setCurrent(e,T.id),e.setSetting("console_owner",null));else if(!T.ok&&u&&r.linkProblem)throw new Error(r.linkProblem)}function ue(){let r=_(),u=r.cfg;return{...r.status(),config:{url:u.url||"",anonKey:u.anonKey?"\u2022\u2022\u2022\u2022"+String(u.anonKey).slice(-4):"",crewName:u.crewName||""}}}function st(r,u=Date.now()){let l=kt.getMeta(e,r.id);return{...r,remaining:r.starts_at-u,baseline_at:l.baseline_at,progress:kt.progress(r,l,u),urgency:kt.urgency(r.starts_at-u),alerts:kt.alertsFor(r,l,u),supplies:$e.summary(e,r.id),rsvp:le(r.id),locked:L(r.created_by)}}function x(){let r=g();if(!r)return{enabled:!1,available:!1,hasPasscode:!1,running:!1,port:null,peers:[]};let u=e.getSetting("lan",{enabled:!1});return{enabled:!!u.enabled,available:!0,hasPasscode:!!u.passcode,running:!!r.running,port:r.port,peers:r.list(),blocked:r.blocked&&r.blocked()||""}}async function Et(){let r=g();if(!r)return;let u=e.getSetting("lan",{enabled:!1});if(!u.enabled)return r.running&&r.stop();try{await r.start(u.passcode),d(`LAN sync listening on ${r.port}`)}catch(l){d("LAN sync failed to start: "+l.message),o.send("toast",{level:"error",text:"LAN sync could not start: "+l.message})}}function pt(){let r=e.getSetting("seed_user");if(!r)return;e.get("SELECT 1 AS x FROM events WHERE created_by = ? LIMIT 1",[r])||e.get("SELECT 1 AS x FROM messages WHERE user_id = ? LIMIT 1",[r])||e.run("DELETE FROM users WHERE id = ?",[r]),e.setSetting("seed_user",null)}function Ct(r,u){let l=S();if(!l.notifications.enabled)return;let h=u.sec===0?`\u{1F680} ${r.name} \u2014 launch`:`${u.label}: ${r.name}`,T=u.sec===0?"The mission is starting now.":`Starts ${new Date(r.starts_at).toLocaleString()}`;o.send("alert",{eventId:r.id,title:h,body:T,sec:u.sec}),l.notifications.desktop&&o.notify(h,T,{silent:!l.sound,open:r.id?{view:"countdown",eventId:r.id}:null})}function sn(r,u,l){if(Ge())return;if(r==="requests")return xn(u,l);if(r==="loadouts"){let C=p();if(l||u.deleted||C&&u.user_id===C.id||Date.now()-Number(u.created_at)>10*6e4)return;let z=(N.get(e,u.user_id)||{}).name||"A crew member";o.send("toast",{level:"info",text:`${z} shared a build: ${u.ship} \xB7 ${u.name}`});return}if(r!=="messages"||u.deleted)return;if(u.channel===ae.CHANNEL)return rn(u,l);if(u.channel===te.CHANNEL||u.channel.startsWith(te.UPDATES))return j(u,l);let h=p();if(h&&u.user_id===h.id)return;if(u.channel.startsWith("ack:")){N.isTop(h)&&o.send("changed");return}if(u.channel==="announce"){if(Date.now()-Number(u.created_at)>14*864e5)return;let C=ft(u);o.send("announce",C);let z=S();z.notifications.enabled&&z.notifications.desktop&&o.notify(`Announcement from ${C.from}`,String(u.body).slice(0,180),{silent:!1,open:{view:"comms",channel:"announce"}});return}if(Ce(u.channel)&&!_e(h,u.channel)||Date.now()-Number(u.created_at)>5*6e4)return;let T=N.get(e,u.user_id),b=u.channel==="crew"?"All crew":Ce(u.channel)?qe(u.channel).title+(u.channel.startsWith("rq:")?" (request chat)":" (private)"):(ve.get(e,u.channel)||{}).name||"Mission",A={id:u.id,channel:u.channel,channelName:b,from:T?T.name:"Crew member",body:String(u.body).slice(0,140)};o.send("message",A);let k=S();k.notifications.enabled&&k.notifications.desktop&&!o.isFocused()&&o.notify(`${A.from} \xB7 ${b}`,A.body,{silent:!k.sound,open:{view:"comms",channel:u.channel}})}function xn(r,u){let l=p();if(!l||r.deleted)return;let h=null;if(u)r.user_id===l.id&&r.status==="claimed"&&r.claimed_by&&r.claimed_by!==u.claimed_by&&r.claimed_by!==l.id?h={kind:"claimed",title:`${(N.get(e,r.claimed_by)||{}).name||"A crew member"} claimed your request`,body:r.title}:r.user_id===l.id&&u.status==="claimed"&&r.status==="open"&&u.claimed_by&&u.claimed_by!==l.id?h={kind:"unclaimed",title:`${(N.get(e,u.claimed_by)||{}).name||"A crew member"} dropped their claim`,body:`${r.title} is open again.`}:r.claimed_by===l.id&&u.status!==r.status&&(r.status==="done"||r.status==="cancelled")&&r.user_id!==l.id&&(h={kind:r.status,title:r.status==="done"?"Request marked delivered":"Request cancelled",body:r.title});else{if(r.user_id===l.id||r.status!=="open"||Date.now()-Number(r.created_at)>10*6e4)return;let b=(N.get(e,r.user_id)||{}).name||"Crew member",A=Number(r.qty)?`${r.qty} ${r.unit||""} `.replace(/\s+$/," "):"";h={kind:"new",title:`${r.urgent?"Urgent request":"New request"} from ${b}`,body:`${A}${r.title}${r.location?" \u2192 "+r.location:""}`}}if(!h)return;o.send("request",{id:r.id,...h});let T=S();T.notifications.enabled&&T.notifications.desktop&&!o.isFocused()&&o.notify(h.title,h.body,{silent:!T.sound,open:{view:"requests"}})}function Qt(){return{mode:Ot.mode(e),list:Ot.list(e),fresh:Ot.FRESH_MS,now:Date.now()}}function Dt(){D("ranks");let r=_();if(!r.enforcing)throw new Error("Blocking works through the Internet Crew Link. Set it up in Settings first.");if(r.rules.rules<4)throw new Error("The crew server needs the newest setup SQL before you can block anyone. Settings \u2192 Internet Crew Link \u2192 Copy setup SQL, paste it in the Supabase SQL Editor and click Run.");return r}let Un={rank:"Only a General or Administrator can block someone.",self:"You cannot block yourself.",higher:"Only an Administrator can block a General or an Administrator.",missing:"That person is no longer on the crew.",no_login:"No login is linked to this profile, so there is nothing to block. Use Remove instead."};async function Ie(r){for(let u=0;u<40&&r.busy;u++)await new Promise(l=>setTimeout(l,100));await r.syncNow()}async function wt({code:r,name:u,callsign:l,email:h,password:T}){let b=_(),A=Fs(r),k=!!(h||T);if(!k&&b.requireLogin)throw new Error("Enter an email and a password: Dead Orbit opens only for people who are signed in.");if(!k&&!String(u||"").trim())throw new Error("Enter the name your crew will see.");if(k&&(!h||!T))throw new Error("Enter both an email and a password, or leave both empty.");let C=b.cfg,z=!k&&b.session&&C.url===A.url;b.stop(),b.setCfg({url:A.url,anonKey:A.anonKey,secret:A.secret,crewName:A.crewName,enabled:!1}),e.setSetting("cloud_member",!1),k?await b.signInOrUp(h,T):z||await b.signInAnon();try{await b.claim(!1)}catch(fe){if(fe.code!=="removed"||k)throw fe;await b.signInAnon(),await b.claim(!1)}if(!String(u||"").trim()){let fe=await b.checkRules().catch(()=>null);if(fe&&!fe.me&&!e.getSetting("crew_identity_"+A.url))throw new Error("This login has no profile on the crew yet. Enter the name your crew will see.")}b.resetCursors(),b.setCfg({enabled:!0}),await b.pull(),pt();let Ye=k?b.profileId():null,xt=e.getSetting("crew_identity_"+A.url),X=Ye&&N.get(e,Ye)||xt&&N.get(e,xt),Z=!!(X&&Ye&&X.id===Ye),ot=await b.checkRules().catch(()=>null);if(ot){if(ot.me){if(X=N.get(e,ot.me),!X)throw new Error("This login belongs to a crew profile that was removed. Ask a General or Administrator.");Z=!0}else if(X){let fe=await b.bind(X);fe.ok?fe.id!==X.id&&(X=N.get(e,fe.id),Z=!0):X=null}if(!X&&!String(u||"").trim())throw new Error((b.linkProblem&&!/Join again/.test(b.linkProblem)?b.linkProblem+" ":"")+"Enter the name your crew will see to join as a new crew member.")}if(!X){if(!String(u||"").trim())throw new Error("This login has no profile on the crew yet. Enter the name your crew will see.");if(X=N.create(e,{name:u,callsign:l,role:"Recruit"}),ot&&!(await b.bind(X)).ok)throw new Error(b.linkProblem)}return e.setSetting("crew_identity_"+A.url,X.id),k&&Ye!==X.id&&await b.linkProfile(X.id).catch(()=>{}),N.setCurrent(e,X.id),e.setSetting("console_owner",null),await b.syncNow(),b.start(),{me:p(),cloud:ue(),restored:Z}}let Ge=()=>{let r=n&&n();return r&&r.gate||""},He=["app.lock","cloud.syncNow","app.openUrl","helper.hide","update.status","update.check","update.restart"],Mn={blocked:["crew.join"],signin:["crew.join","cloud.signIn","cloud.resetPassword","crew.setup","cloud.schemaSql"],save:["crew.join","cloud.saveLogin","cloud.signOut"],update:["cloud.signOut"],offline:["cloud.signOut"]},Le={blocked:"you have been blocked from the crew.",signin:"sign in to your crew first.",save:"save an email login first.",update:"this version is too old for your crew. Update it first.",offline:"connect to the internet so your crew can confirm your login."};function on(){if(Ge())return;let r=p();r&&Ot.heartbeat(e,r.id);let u=ve.list(e).filter(l=>l.starts_at>Date.now()-15*6e4);for(let{event:l,alert:h}of kt.collectDue(e,u))Ct(l,h)}let We={bootstrap:()=>({me:p(),consoleOwner:P(),users:N.list(e),ranks:N.RANKS,topRanks:N.TOP,permissions:N.PERMISSIONS,rankDefaults:N.RANK_DEFAULTS,categories:$e.CATEGORIES,prefs:S(),lan:x(),cloud:ue(),unread:Ze(),requestsNew:mt(),requestKinds:ie.KINDS,requestUnits:ie.UNITS,requestFields:ie.FIELDS,presence:Qt(),storage:o.storage(),platform:o.platform,version:o.version}),"events.list":()=>ve.list(e).map(r=>st(r)),"events.get":r=>{let u=ve.get(e,r);return u?st(u):null},"events.create":r=>{let u=D("missions"),l=r.milestones||S().notifications.milestones;return st(ve.create(e,{...r,milestones:l},u.id))},"events.update":(r,u)=>{D("missions");let l=ve.get(e,r);return l&&be(l.created_by),st(ve.update(e,r,u))},"events.remove":r=>{D("missions");let u=ve.get(e,r);return u&&be(u.created_by),ve.remove(e,r),!0},"items.list":r=>$e.listForEvent(e,r).map(u=>({...u,locked:se(u.created_by)})),"items.create":(r,u)=>$e.create(e,r,u,D("supplies").id),"items.update":(r,u)=>{D("supplies");let l=$e.get(e,r);return l&&ht(l.created_by,"This cargo"),$e.update(e,r,u)},"items.commit":(r,u)=>(D("commit"),$e.commit(e,r,u)),"items.remove":r=>{D("supplies");let u=$e.get(e,r);return u&&ht(u.created_by,"This cargo"),$e.remove(e,r),!0},"rsvp.set":(r,u)=>{let l=D("rsvp");return Qn.set(e,r,l.id,u),le(r)},"rsvp.loadout":(r,u)=>{let l=D("rsvp");return Qn.setLoadout(e,r,l.id,u||{}),le(r)},"rsvp.ships":()=>{let r=p();return Qn.knownShips(e,r?r.id:"")},"messages.list":r=>{if(!he(p(),r))throw new Error("That chat is private.");return ee.list(e,r)},"messages.send":(r,u)=>{let l=Fe(r);return ee.send(e,r,l.id,u)},"messages.remove":r=>{let u=p(),l=ee.get(e,r);return l&&(l.user_id!==(u&&u.id)&&(Ce(l.channel)||l.channel==="announce"||l.channel.startsWith("ack:")?D("ranks"):D("moderate")),ee.remove(e,r)),!0},"messages.channels":()=>Dn(),"messages.channel":r=>{if(!he(p(),r))throw new Error("That chat is private.");return qe(r)},"messages.dm":r=>{let u=p();if(!u)throw new Error("Pick who is using this console first.");if(!N.get(e,r)||r===u.id)throw new Error("Pick someone else on the crew.");return qe(ee.dmChannel(u.id,r))},"messages.requestChat":r=>{let u=ie.get(e,r);if(!u)throw new Error("That request is gone.");let l="rq:"+u.id;if(!he(p(),l))throw new Error("Only the person who asked and the person who claimed it can open this chat.");return qe(l)},"announce.send":r=>{let u=Fe("announce");return ft(ee.send(e,"announce",u.id,r))},"announce.pending":()=>et(),"announce.ack":r=>{let u=p();if(!u)return!1;let l=ee.get(e,r);return!l||l.channel!=="announce"||(ee.acks(e)[r]||[]).includes(u.id)||ee.send(e,"ack:"+r,u.id,"Acknowledged"),!0},"announce.list":()=>{let r=ee.acks(e),u=N.isTop(p());return ee.list(e,"announce",100).map(l=>ft(l,u?r[l.id]||[]:void 0))},"messages.read":r=>{let u=e.getSetting("seen",{});return u[r]=Date.now(),e.setSetting("seen",u),Ze()},"messages.unread":()=>Ze(),"comms.active":r=>(_().setFast(!!r),!0),"loadouts.list":()=>en.list(e).map(nt),"loadouts.save":r=>{let u=p();if(!u)throw new Error("Pick who is using this console first.");return nt(en.create(e,u.id,r||{}))},"loadouts.update":(r,u)=>(it(r),nt(en.update(e,r,u||{}))),"loadouts.remove":r=>(it(r),en.remove(e,r),!0),"hangar.get":()=>{let r=p(),u=(e.getSetting("hangar",{})||{})[r?r.id:""]||{};return{ships:r?At.names(je(r)):[],parts:u.parts&&typeof u.parts=="object"?u.parts:{}}},"hangar.set":r=>{let u=p();if(!u)throw new Error("Pick who is using this console first.");let l=e.getSetting("hangar",{})||{},h={};for(let[b,A]of Object.entries(r&&r.parts||{}).slice(0,2e3)){let k=Math.floor(Number(A));k>0&&(h[String(b).slice(0,120)]=Math.min(k,999))}let T=rt(u,At.addMissing(je(u),r&&r.ships));return l[u.id]={ships:At.names(T),parts:h},e.setSetting("hangar",l),l[u.id]},"fleet.get":()=>{let r=p();return r?je(r):[]},"fleet.set":r=>{let u=p();if(!u)throw new Error("Pick who is using this console first.");return rt(u,r)},"fleet.fit":(r,u,l,h,T)=>{let b=p();if(!b)throw new Error("Pick who is using this console first.");let A=je(b),k=r?A.find(z=>z.id===r):null;if(r&&!k)throw new Error("That ship is no longer in your fleet.");k||(k={ship:u,added:Date.now()},A.push(k)),Object.assign(k,{fit:l,stats:h,build:T||"",upd:Date.now()});let C=rt(b,A);return C.find(z=>z.id===k.id)||C[C.length-1]},"dps.fits":()=>e.getSetting("dps_fits",{}),"dps.fit":(r,u)=>{let l=e.getSetting("dps_fits",{}),h=String(r||"").slice(0,80);return h&&(Array.isArray(u)&&u.length?l[h]=u.slice(0,300):delete l[h],e.setSetting("dps_fits",l)),!0},"requests.list":()=>ie.list(e).map(Ee),"requests.create":r=>Ee(ie.create(e,D("requests").id,r||{})),"requests.update":(r,u)=>(xe(r,"edit"),Ee(ie.update(e,r,u||{}))),"requests.claim":r=>{let u=D("requests");return xe(r,"claim"),Ee(ie.claim(e,r,u.id))},"requests.unclaim":r=>(xe(r,"unclaim"),Ee(ie.unclaim(e,r))),"requests.done":r=>(xe(r,"done"),Ee(ie.setStatus(e,r,"done"))),"requests.reopen":r=>(xe(r,"reopen"),Ee(ie.setStatus(e,r,"open"))),"requests.cancel":r=>(xe(r,"cancel"),Ee(ie.setStatus(e,r,"cancelled"))),"requests.remove":r=>(xe(r,"remove"),ie.remove(e,r),!0),"requests.seen":()=>(e.setSetting("seen_requests",Date.now()),0),"challenges.list":()=>({list:ae.list(e).map(Se),board:W()}),"challenges.create":r=>Se(ae.create(e,D("chat").id,r||{})),"challenges.update":(r,u)=>(Qe(r,"edit"),Se(ae.update(e,r,u||{}))),"challenges.accept":(r,u)=>(Qe(r,"accept"),Se(ae.accept(e,r,p().id,u||{}))),"challenges.decline":r=>(Qe(r,"decline"),Se(ae.decline(e,r,p().id))),"challenges.cancel":r=>(Qe(r,"cancel"),Se(ae.cancel(e,r,p().id))),"challenges.result":(r,u)=>(Qe(r,"result"),Se(ae.result(e,r,p().id,u||{}))),"challenges.remove":r=>(Qe(r,"remove"),ae.remove(e,r),!0),"challenges.waiting":()=>{let r=p();return r?ae.list(e).filter(u=>u.status==="open"&&u.from!==r.id&&(u.to===r.id||!u.to)).length:0},"requests.new":()=>mt(),"bugs.list":()=>({list:te.list(e,Be).map(J),top:N.isTop(p()),canReport:N.can(p(),"chat"),statuses:tt}),"bugs.create":r=>pe(te.create(e,D("chat").id,{...r||{},version:o.version,platform:o.platform}).id),"bugs.update":(r,u)=>(De(r,"edit"),te.update(e,r,u||{}),pe(r)),"bugs.status":(r,u)=>(De(r,"status"),te.addUpdate(e,r,p().id,u||{}),pe(r)),"bugs.note":(r,u)=>(De(r,"note"),te.addUpdate(e,r,p().id,{note:u}),pe(r)),"bugs.close":(r,u)=>(De(r,"close"),te.addUpdate(e,r,p().id,{status:"closed",note:u}),pe(r)),"bugs.reopen":(r,u)=>(De(r,"reopen"),te.addUpdate(e,r,p().id,{status:"open",note:u}),pe(r)),"bugs.remove":r=>(De(r,"remove"),te.remove(e,r),!0),"bugs.text":r=>te.asText(pe(r),Y),"bugs.waiting":()=>N.isTop(p())?te.list(e,Be).filter(r=>r.status==="open").length:0,"users.list":()=>N.list(e),"users.create":r=>(D("ranks"),N.create(e,r)),"users.update":(r,u)=>{let l=p(),h=!!l&&l.id===r;return h||D("ranks"),N.update(e,r,u||{},{self:h})},"users.setRank":(r,u)=>(D("ranks"),N.setRank(e,r,u)),"users.setPermission":(r,u,l)=>(D("ranks"),N.setPermission(e,r,u,l)),"users.setRainbow":(r,u)=>{if(D("ranks").role!=="Administrator")throw new Error("Only an Administrator can give someone the Rainbow RGB theme.");return N.setRainbow(e,r,u===!0)},"users.resetPermissions":r=>(D("ranks"),N.resetPermissions(e,r)),"users.remove":async r=>{if(D("ranks").id===r)throw new Error("You cannot remove yourself while you are signed in on this console.");N.remove(e,r);let l=_();if(!l||!l.enforcing)return!0;await Ie(l);let h=!l.lastError;return h&&await Ie(l),h},"users.setCurrent":r=>{let u=D("ranks");N.setCurrent(e,r);let l=e.getSetting("console_owner");return r===l?e.setSetting("console_owner",null):!l&&r!==u.id&&e.setSetting("console_owner",u.id),p()},"users.switchBack":()=>{let r=P();if(!r)throw new Error("This console has not been handed over.");return N.setCurrent(e,r.id),e.setSetting("console_owner",null),p()},"trade.refresh":()=>Cr().fetchTrade(),"trade.detail":r=>Cr().fetchDetail(r),"hangar.epoch":()=>{if(o.platform==="web")throw new Error("REDLINE only shares its sync time with the desktop app. The phone app uses the last known sync time, or set the timer yourself.");return Ms().fetchEpoch()},"app.openUrl":r=>(o.openUrl&&o.openUrl(r),!0),"data.status":()=>o.dataStatus?o.dataStatus():{},"data.update":async r=>{if(!o.dataUpdate)throw new Error("Updating the data needs the desktop app.");return o.dataUpdate(String(r||""))},"data.reload":()=>(o.reloadWindows&&o.reloadWindows(),!0),"data.reset":()=>(o.dataReset&&o.dataReset(),o.reloadWindows&&o.reloadWindows(),!0),"hangar.notify":(r,u)=>{let l=S();return l.notifications.enabled&&l.notifications.desktop&&o.notify(String(r).slice(0,80),String(u).slice(0,200),{silent:!l.sound,open:{view:"hangar"}}),!0},"prefs.set":r=>{let u=S(),l={...u,...r,notifications:{...u.notifications,...r.notifications||{}}};if((typeof l.theme!="string"||!/^[A-Za-z ]{1,24}$/.test(l.theme))&&(l.theme="Dark"),N.DONOR_THEMES.includes(l.theme)&&!(p()||{}).rainbow)throw new Error(l.theme+" is for people who donated. An Administrator turns it on for you on the Crew Roster.");let h=(b,A,k,C)=>Number.isFinite(Number(b))?Math.min(k,Math.max(A,Number(b))):C;"scale"in l&&(l.scale=h(l.scale,.7,1.4,1)),"volume"in l&&(l.volume=h(l.volume,0,1,.7)),l.opacity==null?delete l.opacity:l.opacity=h(l.opacity,0,1,.19),"stars"in l&&(l.stars=h(l.stars,0,2,1)),"scene"in l&&!["stars","planet"].includes(l.scene)&&(l.scene="stars"),"glow"in l&&(l.glow=l.glow!==!1),"enemies"in l&&(l.enemies=l.enemies!==!1),"accent"in l&&!/^(#[0-9a-f]{6})?$/i.test(l.accent||"")&&(l.accent="");let T=b=>Array.isArray(b)?b.filter(A=>typeof A=="string"&&/^[a-z]{2,20}$/.test(A)).slice(0,40):[];return"tabOrder"in l&&(l.tabOrder=T(l.tabOrder)),"hiddenTabs"in l&&(l.hiddenTabs=T(l.hiddenTabs)),"startTab"in l&&!/^[a-z]{2,20}$/.test(l.startTab||"")&&(l.startTab="dashboard"),"helper"in l&&(l.helper=l.helper!==!1),"helperKey"in l&&!Qr.includes(l.helperKey)&&(l.helperKey=Qr[0]),"helperOpacity"in l&&(l.helperOpacity=h(l.helperOpacity,.35,1,1)),"helperAutoHide"in l&&(l.helperAutoHide=l.helperAutoHide!==!1),e.setSetting("prefs",l),o.helper&&["helper","helperKey","helperOpacity","helperAutoHide"].some(b=>b in r)&&o.helper.apply(),l},"helper.status":()=>o.helper?o.helper.status():{available:!1},"discord.status":()=>o.discord?o.discord.status():{available:!1},"discord.setToken":r=>{if(!o.discord)throw new Error("The Discord bot runs in the desktop app.");return o.discord.setToken(r)},"discord.clearToken":()=>{if(!o.discord)throw new Error("The Discord bot runs in the desktop app.");return o.discord.clearToken()},"discord.setOn":r=>{if(!o.discord)throw new Error("The Discord bot runs in the desktop app.");return o.discord.setOn(!!r)},"gamelog.status":()=>o.gameLog?o.gameLog.status():{available:!1},"gamelog.events":r=>o.gameLog?o.gameLog.events(r||{}):[],"gamelog.raw":r=>o.gameLog?o.gameLog.raw(r||{}):[],"gamelog.search":r=>o.gameLog?o.gameLog.search(r||{}):{lines:[],total:0,more:0,scanned:0},"gamelog.setSource":r=>{if(!o.gameLog)throw new Error("Reading Game.log needs the desktop app.");return o.gameLog.setSource(String(r||""))},"gamelog.backups":()=>o.gameLog?o.gameLog.backups():[],"gamelog.openBackup":r=>{if(!o.gameLog)throw new Error("Reading Game.log needs the desktop app.");return o.gameLog.openBackup(String(r||""))},"gamelog.refresh":()=>o.gameLog?(o.gameLog.poll(),o.gameLog.status()):{available:!1},"helper.toggle":()=>o.helper?o.helper.toggle():!1,"helper.hide":()=>o.helper?o.helper.hide():!1,"helper.painted":()=>o.helper?o.helper.painted():!1,"helper.softDraw":r=>o.helper?o.helper.softDraw(r===void 0?void 0:!!r):!1,"helper.resetPosition":()=>o.helper?o.helper.resetPosition():!1,"helper.openMain":(r,u)=>!o.helper||typeof r!="string"||!/^[a-z]{2,20}$/.test(r)?!1:o.helper.openMain(r,u&&typeof u=="object"?JSON.parse(JSON.stringify(u)):{}),"app.setZoom":r=>(o.setZoom&&o.setZoom(Math.min(1.4,Math.max(.7,Number(r)||1))),!0),"presence.list":()=>Qt(),"presence.set":r=>{let u=p();if(!u)throw new Error("Pick who is using this console first.");return Ot.setMode(e,u.id,r),Qt()},"lan.status":()=>x(),"lan.configure":async({enabled:r,passcode:u})=>{if(D("sync"),!g())throw new Error("LAN sync is only in the desktop app.");let l=e.getSetting("lan",{enabled:!1});if(u!=null&&String(u).length){if(String(u).length<4)throw new Error("Passcode needs at least 4 characters.");l.passcode=String(u)}if(l.enabled=!!r,l.enabled&&!l.passcode)throw new Error("Set a crew passcode first.");return e.setSetting("lan",l),await Et(),x()},"lan.syncNow":async()=>{let r=g();if(!r||!r.running)throw new Error("LAN sync is off.");return r.syncAll()},"cloud.configure":({url:r,anonKey:u,crewName:l})=>{D("sync");let h={};return r!=null&&(h.url=String(r).trim().replace(/\/+$/,"")),u&&!String(u).startsWith("\u2022\u2022\u2022\u2022")&&(h.anonKey=String(u).trim()),l!=null&&(h.crewName=String(l).trim().slice(0,60)),_().setCfg(h),ue()},"cloud.createCrew":async(r,u)=>{D("sync");let l=_();if(!l.cfg.url||!l.cfg.anonKey)throw new Error("Enter the Supabase project URL and anon key first.");await l.signInOrUp(r,u);try{await l.claim(!0)}catch(h){if(!/already has a crew/.test(h.message)||!await l.recover())throw new Error("This Supabase project already has a crew and this login is not on it. Use the email you created the crew with, or join with an invite code (Crew \u2192 Join).")}return!l.profileId()&&p()&&await l.linkProfile(p().id).catch(()=>{}),await ce(l,!0),l.setCfg({enabled:!0}),l.resetCursors(),l.start(),ue()},"cloud.signIn":(r,u)=>_().holding(async()=>{let l=_();if(await l.signIn(String(r||"").trim(),u),l.cfg.secret&&await l.claim(!1).catch(()=>{}),l.member||await l.recover(),l.member&&!l.profileId()&&p()&&await l.linkProfile(p().id).catch(()=>{}),l.setCfg({enabled:!0}),!l.member)throw new Error("This login is not on the crew. Join with an invite code.");return await ce(l,l.requireLogin),l.start(),ue()}),"crew.setup":({url:r,anonKey:u,crewName:l,email:h,password:T}={})=>_().holding(async()=>(We["cloud.configure"]({url:r,anonKey:u,crewName:l}),await We["cloud.createCrew"](String(h||"").trim(),T),await Ie(_()),ue())),"cloud.saveLogin":({email:r,password:u})=>_().holding(async()=>{let l=_();if(r=String(r||"").trim(),!r||!u)throw new Error("Enter an email and a password.");if(String(u).length<6)throw new Error("Choose a password of at least 6 characters.");let h=p();await l.saveLogin(r,u);let T=l.rules&&l.rules.me||l.profileId(),b=T&&T!==(h&&h.id)?N.get(e,T):null;return b?(N.setCurrent(e,b.id),e.setSetting("crew_identity_"+l.cfg.url,b.id)):h&&await l.linkProfile(h.id),l.start(),{me:p(),cloud:ue(),restored:!!b}}),"cloud.signOut":()=>(_().signOut(),ue()),"cloud.syncNow":async()=>(await _().syncNow(),ue()),"cloud.schemaSql":()=>{let r=$s(),u=p(),l=_().session;if(!u||!N.isTop(u)||!l||!/^[0-9a-f-]{36}$/i.test(l.uid||"")||!/^[\w-]+$/.test(u.id))return r;let h=String(u.name).replace(/[\r\n]/g," ").slice(0,60);return r+`
-- Links your own login to ${h} (${u.role}) so the crew server knows it is you.
select dorb_link_owner('${l.uid}', '${u.id}');
`},"cloud.linked":async()=>{let r=_();return!N.isTop(p())||!r.enforcing?[]:(await r._rest("rpc/crew_linked",{method:"POST",body:"{}"}).catch(()=>[])||[]).map(l=>typeof l=="string"?l:Object.values(l||{})[0]).filter(Boolean)},"app.lock":async()=>{Ge()==="offline"&&await Ie(_());try{e.saveNow&&await e.saveNow()}catch(b){d("save: "+b.message)}let r=Ge();if(!r)return null;let u=_(),l=u.blocked||{},h=p(),T=u.rules||{};return{kind:r,reason:l.reason||"",at:l.at||0,crewName:l.crewName||u.cfg.crewName||"",prefs:S(),known:!!(u.cfg.url&&u.cfg.anonKey),removed:!!T.removed||T.member===!1,problem:u.linkProblem||"",email:u.session&&u.session.email||"",name:r==="save"&&h?h.name:"",version:o.version,min:T.min||"",platform:o.platform}},"crew.block":async({id:r,reason:u,newCode:l}={})=>{let h=Dt(),T=await h._rest("rpc/crew_block",{method:"POST",body:JSON.stringify({p:String(r||""),reason:String(u||"").trim().slice(0,200),new_code:l!==!1})});if(!T||!T.ok)throw new Error(Un[T&&T.why||""]||"The crew server did not block them.");return await Ie(h),!0},"crew.unblock":async r=>{let u=Dt();if(!await u._rest("rpc/crew_unblock",{method:"POST",body:JSON.stringify({b:String(r||"")})}))throw new Error("The crew server did not lift that block. It may be lifted already.");return await Ie(u),!0},"crew.blocked":async()=>await Dt()._rest("rpc/crew_blocked",{method:"POST",body:"{}"})||[],"crew.versions":async()=>{D("ranks");let r=_();if(!r.enforcing||r.rules.rules<5)return[];let u=new Map((await r._rest("rpc/crew_versions",{method:"POST",body:"{}"})||[]).map(l=>[l.id,l]));return N.list(e).filter(l=>u.has(l.id)).map(l=>({name:l.name,...u.get(l.id)}))},"crew.setMinVersion":async r=>{D("ranks");let u=_();if(!u.enforcing)throw new Error("This works through the Internet Crew Link. Set it up in Settings first.");if(u.rules.rules<5)throw new Error("The crew server needs the newest setup SQL first. Press Copy setup SQL, paste it in the Supabase SQL Editor and click Run.");let l=await u._rest("rpc/crew_set_min",{method:"POST",body:JSON.stringify({v:String(r||"")})});if(!l||!l.ok)throw new Error({rank:"Only a General or Administrator can set the oldest version.",newer:"You can only go up to the version you are using yourself."}[l&&l.why]||"The crew server did not accept that version.");return await Ie(u),ue()},"cloud.unlink":async r=>{D("ranks");let u=_();if(!u.enforcing)throw new Error("The crew server does not check ranks yet.");if(!await u._rest("rpc/crew_unlink",{method:"POST",body:JSON.stringify({p:String(r||"")})}))throw new Error("The crew server refused: only Generals and Administrators can reset a login, and not their own.");return!0},"crew.resetCode":async r=>{D("ranks");let u=_();if(!u.enforcing)throw new Error("Reset password works through the Internet Crew Link. Set it up in Settings first.");if(u.rules.rules<7)throw new Error("The crew server needs the newest setup SQL before you can reset passwords. Settings \u2192 Internet Crew Link \u2192 Copy setup SQL, paste it in the Supabase SQL Editor and click Run.");let l=await u._rest("rpc/crew_reset_code",{method:"POST",body:JSON.stringify({p:String(r||"")})});if(!l||!l.ok)throw new Error({rank:"Only a General or Administrator can reset a password.",self:"To change your own password use Settings \u2192 Internet Crew Link \u2192 Change password.",higher:"Only an Administrator can reset a General's or an Administrator's password.",missing:"That person is no longer on the crew.",no_login:"No login is linked to this profile, so there is no password to reset.",no_email:"They joined with just an invite code and never saved a login, so there is no password to reset."}[l&&l.why||""]||"The crew server did not make a reset code.");return{code:l.code,expires:l.expires,email:l.email||""}},"cloud.resetPassword":async({email:r,code:u,password:l,invite:h}={})=>{let T=_();r=String(r||"").trim();let b=String(h||"").trim()?Fs(h):null;if(!b&&!(T.cfg.url&&T.cfg.anonKey))throw new Error("Paste your crew's invite code first.");return await T.resetPassword(r,u,l,b||T.cfg),b?T.holding(()=>wt({code:h,email:r,password:l})):We["cloud.signIn"](r,l)},"cloud.changePassword":async r=>(await _().changePassword(r),!0),"cloud.invite":()=>(D("invite"),{code:_().invite(),crewName:_().cfg.crewName||"Dead Orbit crew"}),"crew.join":r=>_().holding(()=>wt(r||{})),"app.launchMode":r=>(o.launchMode(!!r),!!r),"app.testAlert":()=>(Ct({name:"Test transmission",id:null,starts_at:Date.now()},{label:"T-0",sec:0}),!0),"app.openDataFolder":()=>o.openDataFolder(),"update.status":()=>({...o.updater?o.updater.status():{state:"off",canInstall:!1},auto:e.getSetting("auto_update",!0)!==!1}),"update.check":async()=>({...o.updater?await o.updater.check(!0):{state:"off"},auto:e.getSetting("auto_update",!0)!==!1}),"update.restart":()=>!!(o.restartToUpdate&&o.restartToUpdate()),"update.setAuto":r=>(e.setSetting("auto_update",!!r),!!r)};async function an(r,u){let l=We[r];if(!l)return{error:"Unknown command "+r};let h=Ge();if(h&&!He.includes(r)&&!Mn[h].includes(r))return{error:"Dead Orbit is locked: "+Le[h]};try{return{ok:await l(...Array.isArray(u)?u:[])}}catch(T){return{error:T.message||String(T)}}}return{api:We,call:an,onNewRow:sn,tick:on,startLan:Et,prefs:S,me:p,goingAway:()=>{let r=p();return r?Ot.goingAway(e,r.id):null}}}qs.exports={createCore:Cl,DEFAULT_PREFS:Dr,HELPER_KEYS:Qr}});var js=H((_c,Ql)=>{Ql.exports={name:"dead-orbit",productName:"Dead Orbit",version:"1.0.33",displayVersion:"1.33",description:"Dead Orbit",main:"main.js",author:"Dead Orbit",scripts:{start:"electron .",dist:"electron-builder --win portable","dist:dir":"electron-builder --win dir"},build:{appId:"com.deadorbit.app",productName:"Dead Orbit",files:["main.js","preload.js","src/**/*","scripts/update-*.js","scripts/game-version.js","!src/database/*.db","!node_modules/@node-llama-cpp/win-x64-cuda/**","!node_modules/@node-llama-cpp/win-x64-cuda-ext/**","!node_modules/@node-llama-cpp/win-x64-vulkan/**","!node_modules/@node-llama-cpp/win-arm64/**"],win:{target:"portable",executableName:"DeadOrbit",icon:"src/assets/logo/icon.ico"},mac:{target:"dmg",icon:"src/assets/logo/icon.png"},portable:{artifactName:"DeadOrbit.exe"},directories:{output:"dist"},asarUnpack:["node_modules/node-llama-cpp/**","node_modules/@node-llama-cpp/**"],extraResources:[{from:"models",to:"models",filter:["*.gguf"]},{from:"native/keywatch.exe",to:"keywatch.exe"}]},dependencies:{"@fontsource/exo-2":"^5.3.0","@fontsource/orbitron":"^5.3.0","@node-llama-cpp/win-x64":"^3.22.4","node-llama-cpp":"^3.22.4","sql.js":"^1.17.0"},devDependencies:{"@electric-sql/pglite":"^0.6.3","@huggingface/transformers":"^4.3.2",electron:"^41.7.1","electron-builder":"^26.18.0",esbuild:"^0.25.12",supabase:"^3.6.0"}}});var{WebDatabase:Dl}=ui(),xl=sr(),{CloudSync:Ul}=ur(),{createCore:Ml}=Bs(),Gs=js(),Pl=Gs.displayVersion||Gs.version,xr={},nn=(e,n)=>(xr[e]||[]).forEach(s=>{try{s(n)}catch(o){console.error(o)}}),ge=null,tn=null,vt=null,$l="serviceWorker"in navigator?navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null),Hs={send:nn,notify(e,n,{silent:s,open:o}={}){!("Notification"in window)||Notification.permission!=="granted"||$l.then(d=>d?d.showNotification(e,{body:n,icon:"icons/icon-192.png",badge:"icons/icon-192.png",silent:!!s,data:o||null,tag:o&&(o.eventId||o.channel)||void 0}):new Notification(e,{body:n,icon:"icons/icon-192.png",silent:!!s})).catch(()=>{})},isFocused:()=>document.visibilityState==="visible"&&document.hasFocus(),storage:()=>({dir:"In this app on this device",encrypted:"web"}),platform:"web",version:Pl,launchMode(e){let n=document.documentElement;try{e&&!document.fullscreenElement&&n.requestFullscreen&&n.requestFullscreen().catch(()=>{}),!e&&document.fullscreenElement&&document.exitFullscreen().catch(()=>{})}catch{}},openDataFolder(){throw new Error("The phone app keeps its data inside the app.")}};document.addEventListener("fullscreenchange",()=>nn("fullscreen",!!document.fullscreenElement));if("serviceWorker"in navigator){navigator.serviceWorker.addEventListener("message",s=>{s.data&&s.data.type==="open"&&s.data.open&&nn("open",s.data.open)});let e=!!navigator.serviceWorker.controller,n=!1;navigator.serviceWorker.addEventListener("controllerchange",async()=>{if(!(!e||n)){n=!0;try{ge&&await ge.saveNow()}catch{}location.reload()}})}var Ws=(async()=>{ge=await new Dl().open(),xl.ensureSeed(ge),ge.getSetting("instance_id")||ge.setSetting("instance_id",crypto.randomUUID()),vt=Ml({db:ge,getCloud:()=>tn,getLan:null,host:Hs,log:n=>console.log(n)}),tn=new Ul(ge,{onStatus:n=>nn("cloud-status",n),onNew:(n,s,o)=>vt.onNewRow(n,s,o),log:n=>console.log(n),version:Hs.version,requireLogin:!0});let e=null;ge.onChange(()=>{clearTimeout(e),e=setTimeout(()=>nn("changed"),80),tn.changed()}),tn.start(),vt.tick(),setInterval(()=>vt.tick(),5e3),document.addEventListener("visibilitychange",()=>{document.hidden?ge.saveNow():(vt.tick(),tn.syncNow())}),addEventListener("pagehide",()=>ge.saveNow())})();Ws.catch(e=>{console.error(e);let n=document.getElementById("view");n&&(n.innerHTML=`<div class="empty" style="margin:40px auto;max-width:420px"><span class="orb">Storage unavailable</span>Dead Orbit could not open its storage on this device (${String(e&&e.message||e).replace(/[<>&]/g,"")}). Private browsing blocks it: open it in a normal tab, or add it to your home screen.</div>`)});window.orbit={call:async(e,...n)=>{await Ws;let s=await vt.call(e,n);if(s&&s.error)throw new Error(s.error);return s&&s.ok!==void 0?JSON.parse(JSON.stringify(s.ok)):void 0},on:(e,n)=>{(xr[e]=xr[e]||[]).push(n)}};})();
