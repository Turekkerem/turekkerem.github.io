/* =============================================================================
   terminal.js — Advanced portfolio SSH terminal
   DOM: #term-out #term-in #term-prompt #tmodal #term-open #term-close
   Classes: .ok .bad .warn .mu  (defined in index.html CSS)
   ============================================================================= */
(() => {
'use strict';

/* ── utils ───────────────────────────────────────────────────────────────── */
const $  = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a,b) => Math.floor(Math.random()*(b-a+1))+a;
const hex2 = n => n.toString(16).padStart(2,'0');
const rhex = l => Array.from({length:l},()=>hex2(rnd(0,255))).join('');

/* ══════════════════════════════════════════════════════════════════════════
   SHARED DATA (used by index.html scripts too)
   ══════════════════════════════════════════════════════════════════════════ */
const CERTS = {
  cybermil:{
    title:'CYBER.MIL Certificate',
    description:'Training in cybersecurity fundamentals organized by the Ministry of National Defence.',
    items:[
      {title:'CyberOps Associate (Cisco)',description:'Network fundamentals, incident response, cryptography, attack prevention.'},
      {title:'Akademia Bezpieczeństwa',description:'Digital forensics, ARP poisoning, network attacks with offensive focus.'},
    ]
  },
  sekurak:{
    title:'Sekurak Certifications',
    description:'Hands-on offensive/defensive security by Sekurak experts.',
    items:[
      {title:'10 DEADLY SINS OF A NETWORK ADMINISTRATOR',description:'Common admin mistakes and vulnerabilities.'},
      {title:'OSINT LIVE',description:'Deducing intelligence from images, repos and accounts.'},
      {title:"A HACKER'S VIEW OF FILES",description:'File exploitation and data hiding techniques.'},
      {title:'PROFESSION: PENTESTER',description:'SQLi, XSS and other classic vulnerabilities in Polish companies.'},
      {title:'SECURITY OF WINDOWS & ACTIVE DIRECTORY',description:'Potatoes, DPAPI, physical access attacks.'},
    ]
  },
  tryhackme:{
    title:'TryHackMe Profile & Badges',
    description:'Continuous learning — hundreds of rooms completed.',
    items:[
      'Top 4% weekly ranking',
      'Over 100 completed rooms',
      'Hash Cracker, Gold League 1st Place, Ice, Blue',
      'Member of multiple THM events',
    ]
  },
};

const REPO_NAMES = ['Veneronica','Internal-Monologue-Attack','DPAPI-Abuser-PoC','The-Prude-Project'];
let _repoPromise;
const getRepos = () => (_repoPromise ??= (async () => {
  try { const c = sessionStorage.getItem('repos-v3'); if (c) return JSON.parse(c); } catch {}
  const list = (await Promise.all(REPO_NAMES.map(n =>
    fetch(`https://api.github.com/repos/Turekkerem/${n}`)
      .then(r => r.ok ? r.json() : null).catch(() => null))))
    .filter(Boolean)
    .map(r => ({ name:r.name, url:r.html_url, desc:r.description||'No description.', stars:r.stargazers_count }));
  try { if (list.length) sessionStorage.setItem('repos-v3', JSON.stringify(list)); } catch {}
  return list;
})());

window.PF = { CERTS, getRepos };

/* ══════════════════════════════════════════════════════════════════════════
   VIRTUAL FILE SYSTEM  (Debian 11 / honeypot-style)
   ══════════════════════════════════════════════════════════════════════════ */
const HOSTNAME = 'portfolio';
const IP       = '192.168.1.5';
const HOME     = '/home/kerem';

const FS  = {};   // path → content string
const EXE = new Set(); // chmod +x'd files

const put = (p, c) => { FS[p] = c; };

/* /etc */
put('/etc/passwd',
`root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
bin:x:2:2:bin:/bin:/usr/sbin/nologin
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
backup:x:34:34:backup:/var/backups:/usr/sbin/nologin
nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin
sshd:x:105:65534::/run/sshd:/usr/sbin/nologin
mysql:x:106:112:MySQL Server,,,:/nonexistent:/bin/false
kerem:x:1000:1000:Kerem Ozdogan:/home/kerem:/bin/bash
`);
put('/etc/shadow',
`root:$6$aGtXomfQL$uW6STk8f2Qz:19000:0:99999:7:::
kerem:$1$6orcqVB3$gRrwWXhILJb4Cj5ZhOUt2/:19000:0:99999:7:::
`);
put('/etc/group',
`root:x:0:
sudo:x:27:kerem
www-data:x:33:
mysql:x:112:
kerem:x:1000:
`);
put('/etc/hostname', HOSTNAME+'\n');
put('/etc/hosts', `127.0.0.1\tlocalhost\n127.0.1.1\t${HOSTNAME}\n${IP}\t${HOSTNAME}\n`);
put('/etc/os-release',
`PRETTY_NAME="Debian GNU/Linux 11 (bullseye)"
NAME="Debian GNU/Linux"
VERSION_ID="11"
VERSION="11 (bullseye)"
VERSION_CODENAME=bullseye
ID=debian
HOME_URL="https://www.debian.org/"
`);
put('/etc/issue','Debian GNU/Linux 11 \\n \\l\n\n');
put('/etc/debian_version','11.6\n');
put('/etc/shells','/bin/sh\n/bin/bash\n/bin/dash\n/usr/bin/bash\n');
put('/etc/fstab','UUID=3c1f2a7e-9b1a /  ext4  errors=remount-ro 0  1\ntmpfs /tmp tmpfs defaults 0 0\n');
put('/etc/sudoers',`Defaults\tenv_reset\nDefaults\tmail_badpass\nroot\tALL=(ALL:ALL) ALL\n%sudo\tALL=(ALL:ALL) ALL\n`);
put('/etc/ssh/sshd_config',`PermitRootLogin no\nPasswordAuthentication yes\nUsePAM yes\nX11Forwarding yes\nPrintMotd no\n`);
put('/etc/resolv.conf','# Generated by NetworkManager\nnameserver 8.8.8.8\nnameserver 1.1.1.1\n');
put('/etc/motd',`Linux ${HOSTNAME} 6.8.0-52-generic #53-Ubuntu SMP PREEMPT_DYNAMIC x86_64\n\nThe programs included with the Debian GNU/Linux system are free software;\nthe exact distribution terms for each program are described in the\nindividual files in /usr/share/doc/*/copyright.\n\nDebian GNU/Linux comes with ABSOLUTELY NO WARRANTY, to the extent\npermitted by applicable law.\n`);
put('/etc/crontab','SHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin\n17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly\n25 6\t* * *\troot\ttest -x /usr/sbin/anacron || run-parts /etc/cron.daily\n');
put('/etc/apache2/apache2.conf','# Main Apache server configuration.\nDefaultRuntimeDir /var/run/apache2\nTimeout 300\nKeepAlive On\nMaxKeepAliveRequests 100\n');
put('/etc/mysql/my.cnf','[client-server]\n!includedir /etc/mysql/conf.d/\n!includedir /etc/mysql/mariadb.conf.d/\n');
put('/etc/mysql/mariadb.conf.d/50-server.cnf','[server]\n[mysqld]\nuser = mysql\npid-file = /run/mysqld/mysqld.pid\nsocket = /run/mysqld/mysqld.sock\nbasedir = /usr\ndatadir = /var/lib/mysql\ntmpdir = /tmp\nbind-address = 127.0.0.1\nlog_error = /var/log/mysql/error.log\ncharacter-set-server = utf8mb4\n');

/* /proc */
put('/proc/version','Linux version 6.8.0-52-generic (gcc-13 (Debian 13.2.0-6)) #53-Ubuntu SMP PREEMPT_DYNAMIC\n');
put('/proc/cpuinfo',
`processor\t: 0
vendor_id\t: GenuineIntel
cpu family\t: 6
model\t\t: 183
model name\t: Intel(R) Core(TM) i7-13700K @ 5.4GHz
cpu MHz\t\t: 5400.000
cache size\t: 30720 KB
cpu cores\t: 16
bogomips\t: 10800.00

processor\t: 1
vendor_id\t: GenuineIntel
model name\t: Intel(R) Core(TM) i7-13700K @ 5.4GHz
cpu MHz\t\t: 5400.000
cpu cores\t: 16
`);
put('/proc/meminfo',
`MemTotal:       32768000 kB
MemFree:        18432000 kB
MemAvailable:   24576000 kB
Buffers:          102340 kB
Cached:           801220 kB
SwapCached:            0 kB
SwapTotal:       2097148 kB
SwapFree:        2097148 kB
`);
put('/proc/uptime','273012.00 519721.90\n');
put('/proc/loadavg','0.01 0.05 0.00 1/187 4242\n');

/* /var */
put('/var/log/syslog',`Nov 11 00:00:01 ${HOSTNAME} CRON[1204]: (root) CMD (run-parts /etc/cron.hourly)\nNov 11 00:01:17 ${HOSTNAME} sshd[2210]: Accepted password for kerem from 192.168.1.1 port 51734 ssh2\n`);
put('/var/log/auth.log',`Nov 11 00:00:01 ${HOSTNAME} sudo: kerem : TTY=pts/0 ; PWD=/home/kerem ; USER=root ; COMMAND=/usr/bin/apt update\nNov 11 00:01:17 ${HOSTNAME} sshd[981]: Accepted password for kerem from 192.168.1.1 port 51734 ssh2\nNov 11 00:01:17 ${HOSTNAME} sshd[981]: pam_unix(sshd:session): session opened for user kerem\n`);
put('/var/log/apache2/access.log','192.168.1.1 - - [11/Nov/2026:00:00:01 +0000] "GET / HTTP/1.1" 200 648\n192.168.1.100 - - [11/Nov/2026:00:12:34 +0000] "GET /admin HTTP/1.1" 404 1337\n');
put('/var/log/mysql/error.log',`2026-11-11  0:00:01 0 [Note] /usr/sbin/mariadbd (mysqld 10.5.23-MariaDB) starting as process 301\n2026-11-11  0:00:01 0 [Note] Server socket created on IP: '127.0.0.1'.\n2026-11-11  0:00:01 0 [Note] /usr/sbin/mariadbd: ready for connections.\n`);
put('/var/www/html/index.html','<html><head><title>Portfolio CTF Box</title></head>\n<body><h1>It works!</h1><!-- FLAG: web{h1dd3n_c0mm3nt_flag} --></body></html>\n');
put('/run/mysqld/mysqld.pid','301\n');
put('/var/lib/mysql/ctf_db/users.ibd','[binary InnoDB data file]\n');
put('/var/backups/shadow.bak',`root:$6$aGtXomfQL$uW6STk8f2Qz:19000:0:99999:7:::\nkerem:$1$6orcqVB3$gRrwWXhILJb4Cj5ZhOUt2/:19000:0:99999:7:::\n`);

/* /root */
put('/root/.bashrc',"export LS_OPTIONS='--color=auto'\nalias ls='ls $LS_OPTIONS'\nalias ll='ls $LS_OPTIONS -l'\n");
put('/root/.profile','if [ -f ~/.bashrc ]; then . ~/.bashrc; fi\n');
put('/root/root.txt','THM{pr1v3l3g3_3sc4l4t10n_m4st3r}\n');
put('/root/.bash_history',`ls -la\ncat /etc/shadow\nmysql -u root -pTooMuchMassToPassThroughSecurity\nexit\n`);
put('/root/.ssh/authorized_keys','ssh-rsa AAAAB3NzaC1yc2EAAAADAQAB... kerem@kali\n');

/* /home/kerem */
put(`${HOME}/.bashrc`,
`# ~/.bashrc
export HISTCONTROL=ignoreboth
shopt -s histappend
HISTSIZE=1000
HISTFILESIZE=2000
alias ls='ls --color=auto'
alias ll='ls -la'
alias grep='grep --color=auto'
alias l='ls -CF'
PS1='\\[\\033[01;32m\\]\\u@\\h\\[\\033[00m\\]:\\[\\033[01;34m\\]\\w\\[\\033[00m\\]\\$ '
`);
put(`${HOME}/.profile`,'if [ -n "$BASH_VERSION" ]; then if [ -f "$HOME/.bashrc" ]; then . "$HOME/.bashrc"; fi; fi\nif [ -d "$HOME/bin" ] ; then PATH="$HOME/bin:$PATH"; fi\n');
put(`${HOME}/.bash_logout`,'if [ "$SHLVL" = 1 ]; then [ -x /usr/bin/clear_console ] && /usr/bin/clear_console -q; fi\n');
put(`${HOME}/.bash_history`,
`ls -la
cd /home/kerem
cat about_me
sudo -l
chmod +x linpeas.sh
./linpeas.sh
mysql -u root -pTooMuchMassToPassThroughSecurity ctf_db
find / -perm /4000 -type f 2>/dev/null
cat /etc/passwd | awk -F: '$3==0'
ssh-keygen -t ed25519
`);
put(`${HOME}/about_me`,
`Cybersecurity undergraduate at AGH University of Krakow.
Researching low-level system internals, cryptography, and offensive tooling.
Favourite vulnerability: Pixie-Dust (WPS).
Favourite food: spinach pancakes.
TryHackMe: Top 4% worldwide.
`);
put(`${HOME}/notes.txt`,
`TODO:
- Research WPS Pixie-Dust countermeasures
- Finish DPAPI abuser PoC
- Write blog post about PQC migration
- Try new aircrack-ng wordlist against neighbor's WPA2 (authorised test!)
- Check if CVE-2024-1234 affects our Apache version
`);
put(`${HOME}/linpeas.sh`,
`#!/bin/bash
# LinPEAS - Linux Privilege Escalation Awesome Script
# https://github.com/carlospolop/privilege-escalation-awesome-scripts-suite
echo "[+] Starting LinPEAS..."
`);
put(`${HOME}/wpa_handshake.cap`,'[binary 802.11 capture — WPA2 handshake with HomeWiFi]\n');
put(`${HOME}/thm_rooms.csv`,
`room,points,difficulty,completed
Blue,90,easy,yes
Ice,120,easy,yes
HashCracker,60,easy,yes
SteelMountain,150,medium,yes
AttacktiveDirectory,210,medium,yes
WindowsPrivEsc,300,hard,yes
Bloodhound,280,hard,yes
HackPark,180,medium,yes
VulnNet,240,hard,yes
Alfred,200,medium,yes
`);
put(`${HOME}/.ssh/id_rsa`,
`-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAA... (protected)
-----END OPENSSH PRIVATE KEY-----
`);
put(`${HOME}/.ssh/id_rsa.pub`,'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC... kerem@portfolio\n');
put(`${HOME}/.ssh/known_hosts`,'github.com ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABBBEmKSENjQEezOmxkZMy7opKgwFB9nkt5YRrYMjNuG5N87uRgg6CLrbo5wAdT/y6v0mKV0U2w0WZ2YB/++Tpockg=\n');

/* cert + project files — readable by cat, less, etc. */
for (const [k, c] of Object.entries(CERTS)) {
  const lines = [c.title, c.description, ''];
  for (const item of c.items) {
    if (typeof item === 'string') lines.push('  * ' + item);
    else lines.push('  [' + item.title + ']\n    ' + item.description);
  }
  FS[`${HOME}/certificates/${k}.txt`] = lines.join('\n') + '\n';
}

/* extra info files */
put(`${HOME}/certificates/README`,
  `Certificates:\n  cybermil.txt  — CYBER.MIL training\n  sekurak.txt   — Sekurak courses\n  tryhackme.txt — TryHackMe badges\n`);

/* /home/kerem/projects/ — populated async from GitHub; fallback static entries */
const STATIC_PROJECTS = {
  'Veneronica':
    'OSINT framework for correlating usernames, emails, images and metadata across public sources.\n' +
    'Includes EXIF analysis, reverse-image correlation and social-graph mapping.\n',
  'Internal-Monologue-Attack':
    'PoC: extracts NetNTLMv1 responses without touching LSASS.\n' +
    'Demonstrates how legacy authentication can be abused on hardened Windows systems.\n',
  'DPAPI-Abuser-PoC':
    'Research into Windows DPAPI abuse for credential extraction without admin rights.\n' +
    'Extracts secrets from Chrome, Edge, and third-party vaults via COM interfaces.\n',
  'The-Prude-Project':
    'Educational ransomware prototype for academic and defensive research.\n' +
    'Implements AES-256 payloads + hybrid encryption scheme (RSA key wrapping).\n',
};
for (const [name, desc] of Object.entries(STATIC_PROJECTS)) {
  FS[`${HOME}/projects/${name}.md`] = `# ${name}\n\n${desc}`;
}
put(`${HOME}/projects/README`,
  `Projects:\n` + Object.keys(STATIC_PROJECTS).map(n => `  ${n}.md`).join('\n') + '\n');

/* async: overwrite with live GitHub descriptions when available */
getRepos().then(repos => {
  for (const r of repos) {
    FS[`${HOME}/projects/${r.name}.md`] =
      `# ${r.name}\n\n${r.desc}\n\nStars: ${r.stars}\nURL: ${r.url}\n`;
  }
}).catch(() => {});


/* /usr/bin simulated executables */
for (const b of ['bash','sh','python3','perl','ruby','nc','ncat','netcat','socat',
  'gcc','make','git','curl','wget','vim','nano','less','more',
  'sudo','su','passwd','id','whoami','uname','hostname',
  'ls','cat','grep','find','awk','sed','sort','uniq','cut','tr','wc',
  'head','tail','touch','mkdir','rm','cp','mv','chmod','chown',
  'ps','top','kill','free','df','du','uptime','w','who','last',
  'ip','ifconfig','ss','netstat','ping','nmap','curl','wget',
  'base64','sha256sum','md5sum','sha1sum','xxd','strings','od',
  'ssh','scp','rsync','sftp','mysql','mariadb',
  'lscpu','lsblk','mount','dmesg','lsmod','strace',
  'objdump','readelf','nm','file','stat',
  'openssl','gpg','ssh-keygen',
  'python','python3','pip','pip3','node','npm',
]) put(`/usr/bin/${b}`, `\x7fELF binary — ${b}`);

for (const s of ['sshd','apache2','mariadbd','cron','iptables','ufw','update-grub'])
  put(`/usr/sbin/${s}`, `\x7fELF binary — ${s}`);

/* mysql data */
const MYSQL_DB = {
  ctf_db:{
    users:{
      cols:['id','username','password_hash','email','role'],
      rows:[
        [1,'admin','21232f297a57a5a743894a0e4a801fc3','admin@ctf.local','admin'],
        [2,'tom','0d0368ef3c7777f7bf7b6f983ccc6d75','tom@ctf.local','user'],
        [3,'cloud_ia','a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4','cloud_ia@ctf.local','user'],
        [4,'guest','084e0343a0486ff05530df6c705c8bb4','guest@ctf.local','guest'],
        [5,'svc_backup','b4ck4p2019x!','backup@ctf.local','service'],
      ]
    },
    challenges:{
      cols:['id','title','category','points','active'],
      rows:[
        [1,'Hidden Comment','web',100,1],
        [2,'Weak Hash','crypto',150,1],
        [3,'Log Poisoning','web',200,1],
        [4,'Backup Leak','forensics',250,1],
        [5,'Privilege Ladder','privesc',300,0],
      ]
    },
    settings:{
      cols:['k','v'],
      rows:[['site_name','CTF Box'],['version','1.4.2'],['admin_email','admin@ctf.local'],['registration','open']]
    },
  },
  infra:{
    credentials:{
      cols:['id','system','username','password','notes'],
      rows:[
        [1,'ctf-box','cloud_ia','WhoLeftThisGasGiantInTheKitchen?','automation account'],
        [2,'mail-relay','postmaster','Sm0keSignal#42','legacy — decommission'],
        [3,'nas01','svc_nas','pa55-nas-2019','read-only share'],
      ]
    },
  },
};
let _mysql_cur_db = '';

/* ── VFS helpers ─────────────────────────────────────────────────────────── */
function resolvePath(p, cwd = S.cwd) {
  if (!p || p === '~') return HOME;
  if (p.startsWith('~/')) p = HOME + p.slice(1);
  if (!p.startsWith('/')) p = cwd + '/' + p;
  const parts = [];
  for (const x of p.split('/')) {
    if (!x || x === '.') continue;
    else if (x === '..') parts.pop();
    else parts.push(x);
  }
  return '/' + parts.join('/');
}

const IMPLICIT_DIRS = new Set([
  '/','/etc','/etc/ssh','/etc/apache2','/etc/mysql','/etc/mysql/conf.d',
  '/etc/mysql/mariadb.conf.d','/proc','/var','/var/log','/var/log/apache2',
  '/var/log/mysql','/var/www','/var/www/html','/var/lib','/var/lib/mysql',
  '/var/lib/mysql/ctf_db','/var/backups','/run','/run/mysqld','/root',
  '/root/.ssh','/home','/usr','/usr/bin','/usr/sbin','/usr/lib',
  '/usr/share','/usr/local','/bin','/sbin','/lib','/lib64','/tmp',
  '/dev','/dev/pts','/boot','/srv','/opt','/mnt','/media','/sys',
  HOME, `${HOME}/.ssh`, `${HOME}/projects`, `${HOME}/certificates`,
]);

function isDir(p) {
  if (IMPLICIT_DIRS.has(p)) return true;
  if (p in FS) return false;
  const pref = p.endsWith('/') ? p : p + '/';
  return Object.keys(FS).some(k => k.startsWith(pref));
}
function isFile(p) { return p in FS; }
function exists(p) { return isFile(p) || isDir(p); }

function lsDir(p) {
  const prefix = p.endsWith('/') ? p : p + '/';
  const seen = new Set();
  const result = [];
  for (const k of Object.keys(FS)) {
    if (!k.startsWith(prefix)) continue;
    const name = k.slice(prefix.length).split('/')[0];
    if (name && !seen.has(name)) { seen.add(name); result.push([name, false]); }
  }
  for (const d of IMPLICIT_DIRS) {
    if (!d.startsWith(prefix) || d === p) continue;
    const rest = d.slice(prefix.length);
    if (!rest.includes('/')) {
      const name = rest;
      if (name && !seen.has(name)) { seen.add(name); result.push([name, true]); }
    }
  }
  // mark actual files vs dirs
  return result.map(([n, _]) => [n, isDir(prefix + n)]).sort((a,b)=>a[0].localeCompare(b[0]));
}

const LOCKED = ['/etc/shadow','/root',`${HOME}/.ssh/id_rsa`,'/var/backups/shadow.bak'];
const isLocked = (p, root) => !root && LOCKED.some(l => p === l || p.startsWith(l + '/'));

function readFile(p, root = S.root) {
  const full = resolvePath(p);
  if (isLocked(full, root)) throw `${p}: Permission denied`;
  if (full in FS) return FS[full];
  if (isDir(full)) throw `${p}: Is a directory`;
  throw `${p}: No such file or directory`;
}

function srcText(files, ctx) {
  if (!files.length) return ctx.stdin ?? '';
  return files.map(f => readFile(f, ctx.root)).join('\n');
}

const lns = t => { const l = t.split('\n'); if (l.at(-1) === '') l.pop(); return l; };

/* ══════════════════════════════════════════════════════════════════════════
   SHELL STATE
   ══════════════════════════════════════════════════════════════════════════ */
const S = {
  user: 'kerem', cwd: HOME, root: false, oldpwd: null,
  hist: [], hi: 0,
  msfActive: false, msfModule: '', msfModuleFull: '', meterpreter: false,
  msfVars: { RHOSTS:'10.48.190.193', LHOST:'192.168.223.160', RPORT:'445', LPORT:'4444' },
  msfSessions: [], msfSessionId: null, msfJobs: [],
  meterPid: 1492, meterCwd: 'C:\\Windows\\system32',
  _mysql: false,
  aliases: { ll:'ls -la', la:'ls -A', l:'ls -CF' },
};

/* ══════════════════════════════════════════════════════════════════════════
   COMMAND REGISTRY
   ══════════════════════════════════════════════════════════════════════════ */
const CMD = {};
const def = (name, summary, usage, help, fn) => { CMD[name] = {summary, usage, help, fn}; };
const manual = n => `NAME\n  ${n} - ${CMD[n]?.summary||'?'}\n\nUSAGE\n  ${CMD[n]?.usage||n}\n\nDESCRIPTION\n  ${CMD[n]?.help||''}`;

const helpAll = () =>
  `Available commands — 'help <cmd>', 'man <cmd>', or '<cmd> --help' for details\n\n` +
  Object.keys(CMD).sort().map(k => '  ' + k.padEnd(16) + CMD[k].summary).join('\n') +
  `\n\nPipes work: cat file | grep pat | awk '{print $1}' | sort | uniq -c\nCtrl+L clear · Tab autocomplete · ↑/↓ history · Esc close`;

/* helper: parse flags */
function parseFlags(args) {
  const fl = new Set(), pos = [];
  for (const a of args) {
    if (a === '--') continue;
    if (a.startsWith('--')) {
      // --color=auto → 'color', --human-readable → 'human-readable', etc.
      fl.add(a.slice(2).split('=')[0]);
      continue;
    }
    if (a.startsWith('-') && a.length > 1 && !/^-\d+$/.test(a)) {
      for (const c of a.slice(1)) fl.add(c);
      continue;
    }
    pos.push(a);
  }
  return { fl, pos };
}

/* ── basic ────────────────────────────────────────────────────────────────── */
def('help','show help or manual','help [command]',
  'Without args: list all commands. With name: show full manual.',
  a => a[0] ? (CMD[a[0]] ? manual(a[0]) : `help: no help topics match '${a[0]}'.`) : helpAll());

def('man','show manual page','man <command>',
  'Interface to system reference manuals (simulated).',
  a => a[0] ? (CMD[a[0]] ? manual(a[0]) : `No manual entry for ${a[0]}`) : 'What manual page do you want?');

def('whoami','print current user','whoami','Prints effective username.',
  () => S.user);

def('id','print uid/gid','id [-u|-g|-G|-n]',
  'Shows uid, gid and supplementary groups.\n  -u user  -g group  -G all groups  -n names',
  a => S.root
    ? 'uid=0(root) gid=0(root) groups=0(root)'
    : `uid=1000(kerem) gid=1000(kerem) groups=1000(kerem),27(sudo)`);

def('pwd','print working directory','pwd','Prints absolute path of CWD.',
  () => S.cwd);

def('hostname','print hostname','hostname [-i|-I|-f]',
  'Prints hostname or IP.\n  -i IP  -I all IPs  -f FQDN',
  a => a.includes('-i') || a.includes('--ip-address') ? IP
     : a.includes('-I') ? IP + ' '
     : HOSTNAME);

def('uname','print system info','uname [-a|-s|-n|-r|-v|-m|-o]',
  'Without opts: kernel name.\n  -a all  -s kernel-name  -n nodename  -r release  -m machine  -o OS',
  a => !a.length || a[0] === '-s' ? 'Linux'
     : a.includes('-a') ? `Linux ${HOSTNAME} 6.8.0-52-generic #53-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`
     : a.includes('-n') ? HOSTNAME
     : a.includes('-r') ? '6.8.0-52-generic'
     : a.includes('-m') ? 'x86_64'
     : a.includes('-o') ? 'GNU/Linux' : 'Linux');

def('date','print current date','date [+FORMAT] [-u] [-d STR]',
  'Prints current date/time.\n  +%Y-%m-%d, +%s, +%H:%M:%S, -u UTC',
  a => {
    const n = new Date();
    const fmt = a.find(x => x.startsWith('+'));
    if (fmt) return fmt.slice(1)
      .replace('%Y', n.getFullYear())
      .replace('%m', String(n.getMonth()+1).padStart(2,'0'))
      .replace('%d', String(n.getDate()).padStart(2,'0'))
      .replace('%H', String(n.getHours()).padStart(2,'0'))
      .replace('%M', String(n.getMinutes()).padStart(2,'0'))
      .replace('%S', String(n.getSeconds()).padStart(2,'0'))
      .replace('%s', Math.floor(n/1000));
    if (a.includes('-u')) return n.toUTCString();
    return n.toString();
  });

def('echo','print arguments','echo [-n] [-e] [text...]',
  'Prints args to stdout.\n  -n no newline  -e enable escape sequences (\\n \\t \\033)',
  a => {
    let nl = true, esc = false;
    while (a[0] === '-n' || a[0] === '-e' || a[0] === '-ne' || a[0] === '-en') {
      if (a[0].includes('n')) nl = false;
      if (a[0].includes('e')) esc = true;
      a = a.slice(1);
    }
    let t = a.join(' ');
    if (esc) t = t.replace(/\\n/g,'\n').replace(/\\t/g,'\t').replace(/\\r/g,'\r').replace(/\\033\[/g,'\x1b[');
    return t + (nl ? '\n' : '');
  });

def('printf','formatted output','printf FORMAT [args...]',
  'C-style printf. Supports %s %d %x %f %o %% and \\n \\t.',
  a => {
    if (!a.length) return '';
    let fmt = a[0].replace(/\\n/g,'\n').replace(/\\t/g,'\t');
    const args = a.slice(1); let i = 0;
    return fmt.replace(/%([sdxXouf%])/g, (m, c) => {
      if (c === '%') return '%';
      const v = args[i++] ?? '';
      if (c === 's') return String(v);
      if (c === 'd' || c === 'i') return String(parseInt(v)||0);
      if (c === 'x') return (parseInt(v)||0).toString(16);
      if (c === 'X') return (parseInt(v)||0).toString(16).toUpperCase();
      if (c === 'o') return (parseInt(v)||0).toString(8);
      if (c === 'f') return (parseFloat(v)||0).toFixed(6);
      if (c === 'u') return String(Math.abs(parseInt(v)||0));
      return m;
    });
  });

def('clear','clear screen','clear','Clears the terminal output. Also Ctrl+L.',
  () => { OUT.replaceChildren(); });

def('reset','reset terminal','reset','Resets the terminal display.',
  () => { OUT.replaceChildren(); });

def('history','command history','history [-c]',
  'Shows typed command history.\n  -c   clears history',
  a => {
    if (a[0] === '-c') { S.hist = []; S.hi = 0; return ''; }
    return S.hist.map((h, i) => String(i+1).padStart(5) + '  ' + h).join('\n');
  });

def('exit','exit shell','exit [code]',
  'Drops from root back to kerem. If already kerem, closes terminal.',
  () => {
    if (S.root) {
      S.root = false; S.user = 'kerem'; S.cwd = HOME; setPrompt();
      return 'logout';
    }
    closeT();
  });

def('logout','logout','logout','Alias of exit.',
  () => CMD.exit.fn([], {}));

def('true','return success','true','Returns 0.',() => '');
def('false','return failure','false','Returns 1 (failure exit code).',() => '__FAIL__');

def('sleep','pause execution','sleep <seconds>',
  'Pauses for given seconds (capped at 5 in browser).',
  async a => { await sleep(Math.min((parseFloat(a[0])||0)*1000, 5000)); });

/* ── filesystem ───────────────────────────────────────────────────────────── */
def('ls','list directory','ls [-a] [-l] [-h] [-i] [-R] [path...]',
  `-a show hidden  -l long format  -h human sizes  -i inodes  -R recursive\nColours: dirs=blue executables=green symlinks=cyan.\nExample: ls -la ~/.ssh`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const paths = pos.length ? pos : ['.'];
    const results = [];
    for (const p of paths) {
      const full = resolvePath(p);
      if (isLocked(full, S.root || ctx?.root)) { results.push(`ls: cannot open directory '${p}': Permission denied`); continue; }
      if (isFile(full)) { results.push(full); continue; }
      if (!isDir(full)) { results.push(`ls: cannot access '${p}': No such file or directory`); continue; }
      let ents = lsDir(full);
      if (!fl.has('a')) ents = ents.filter(([n]) => !n.startsWith('.'));
      if (fl.has('a')) ents = [['.', true], ['..', true], ...ents];
      if (!fl.has('l')) {
        results.push(ents.map(([n, d]) => n + (d ? '/' : '')).join('  '));
        continue;
      }
      const lines = ents.map(([n, d]) => {
        const fp = full + '/' + n;
        const mode = d ? 'drwxr-xr-x' : EXE.has(fp) ? '-rwxr-xr-x' : '-rw-r--r--';
        const sz = d ? '4096' : String((FS[fp]||'').length).padStart(5);
        return `${mode} 1 kerem kerem ${sz.padStart(7)} Nov 11 00:00 ${n}${d ? '/' : ''}`;
      });
      results.push(paths.length > 1 ? `${p}:\n${lines.join('\n')}` : lines.join('\n'));
    }
    return results.join('\n\n');
  });

def('cd','change directory','cd [path]',
  'Changes working directory.\n  Supports .., ~, relative paths. /root requires root.\n  cd -   return to previous directory (OLDPWD)',
  a => {
    let target = a[0];
    // cd - → go to previous directory
    if (target === '-') {
      if (!S.oldpwd) throw 'cd: OLDPWD not set';
      target = S.oldpwd;
      print(target); // bash prints the new dir when using cd -
    } else if (!target) {
      target = HOME;
    }
    const p = resolvePath(target);
    if (!exists(p)) throw `cd: ${target}: No such file or directory`;
    if (isFile(p))  throw `cd: ${target}: Not a directory`;
    if (isLocked(p, S.root)) throw `cd: ${target}: Permission denied`;
    S.oldpwd = S.cwd;
    S.cwd = p;
    setPrompt();
  });

def('cat','concatenate and print files','cat [-n] [-A] [-s] [file...]',
  'Concatenates files to stdout. Protected files require sudo/root.\n  -n number lines  -A show $  -s squeeze blank lines\nExample: cat /etc/passwd | grep kerem\n  sudo cat /etc/shadow',
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    let out = pos.length ? srcText(pos, ctx) : (ctx.stdin ?? '');
    if (fl.has('n')) out = lns(out).map((l,i) => `${String(i+1).padStart(6)}\t${l}`).join('\n');
    if (fl.has('A')) out = out.replace(/\n/g, '$\n');
    if (fl.has('s')) out = out.replace(/\n{3,}/g, '\n\n');
    return out;
  });

def('less','page through file','less [file]','Alias of cat (no paging in browser terminal).',
  (a, ctx) => srcText(a, ctx));
def('more','page through file','more [file]','Alias of cat.',
  (a, ctx) => srcText(a, ctx));

def('head','output first N lines','head [-n N] [file...]',
  'Prints first N lines (default 10).\n  -n N  number of lines',
  (a, ctx) => {
    let n = 10, rest = [...a];
    const i = rest.indexOf('-n');
    if (i >= 0) { n = +rest[i+1]; rest.splice(i,2); }
    else { const j = rest.findIndex(x => /^-\d+$/.test(x)); if (j >= 0) { n = -+rest.splice(j,1)[0]; } }
    const headInput = rest.length ? srcText(rest, ctx) : (ctx.stdin ?? '');
    return lns(headInput).slice(0, n).join('\n');
  });

def('tail','output last N lines','tail [-n N] [-f] [file...]',
  'Prints last N lines (default 10).\n  -n N  -f follow (simulated)',
  (a, ctx) => {
    let n = 10, rest = [...a].filter(x => x !== '-f');
    const i = rest.indexOf('-n');
    if (i >= 0) { n = +rest[i+1]; rest.splice(i,2); }
    const tailInput = rest.length ? srcText(rest, ctx) : (ctx.stdin ?? '');
    return lns(tailInput).slice(-n).join('\n');
  });

def('wc','word/line/byte count','wc [-l|-w|-c|-m] [file...]',
  'Counts lines, words, bytes.\n  -l lines  -w words  -c bytes  -m chars',
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const t = pos.length ? srcText(pos, ctx) : (ctx.stdin ?? '');
    const l = lns(t).length, w = t.split(/\s+/).filter(Boolean).length, b = new TextEncoder().encode(t).length;
    if (fl.has('l')) return String(l);
    if (fl.has('w')) return String(w);
    if (fl.has('c') || fl.has('m')) return String(b);
    return `${String(l).padStart(4)} ${String(w).padStart(4)} ${String(b).padStart(4)}`;
  });

def('touch','create/update file timestamp','touch <file...>',
  'Creates empty file if it does not exist.',
  a => { for (const f of a) { const p = resolvePath(f); if (!(p in FS)) FS[p] = ''; } });

def('mkdir','make directories','mkdir [-p] [-v] <dir...>',
  'Creates directories.\n  -p  create parent directories as needed\n  -v  verbose',
  (a) => {
    const { fl, pos } = parseFlags(a);
    if (!pos.length) throw 'mkdir: missing operand';
    const out = [];
    for (const d of pos) {
      const p = resolvePath(d);
      if (!fl.has('p') && exists(p)) throw `mkdir: cannot create directory '${d}': File exists`;
      IMPLICIT_DIRS.add(p);
      if (fl.has('v')) out.push(`mkdir: created directory '${d}'`);
    }
    return out.join('\n');
  });

def('rm','remove files','rm [-r|-R] [-f] [-v] <file...>',
  'Removes files or directories.\n  -r/-R  recursive  -f  force  -v  verbose\n⚠ sudo rm -rf / triggers kernel panic!',
  async (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    if (!pos.length && !fl.has('f')) throw 'rm: missing operand';
    const hasRoot = pos.some(x => x === '/' || x === '/*' || x === '-rf' || x === '-fr');
    if ((fl.has('r') || fl.has('R')) && (hasRoot || pos.includes('/'))) {
      if (!S.root && !ctx?.root) throw "rm: cannot remove '/': Permission denied";
      return triggerCrash();
    }
    const out = [];
    for (const x of pos) {
      const p = resolvePath(x);
      if (isLocked(p, S.root)) throw `rm: cannot remove '${x}': Permission denied`;
      if (p in FS) { delete FS[p]; if (fl.has('v')) out.push(`removed '${x}'`); }
      else if (!fl.has('f')) throw `rm: cannot remove '${x}': No such file or directory`;
    }
    return out.join('\n');
  });

def('cp','copy files','cp [-r] [-v] <src> <dst>',
  'Copies files or directories.',
  a => {
    const { fl, pos } = parseFlags(a);
    if (pos.length < 2) throw 'cp: missing destination file operand';
    const src = resolvePath(pos[0]), dst = resolvePath(pos[1]);
    if (!(src in FS)) throw `cp: '${pos[0]}': No such file or directory`;
    FS[dst] = FS[src];
    if (fl.has('v')) return `'${pos[0]}' -> '${pos[1]}'`;
  });

def('mv','move/rename files','mv [-v] <src> <dst>',
  'Moves or renames files.',
  a => {
    const { fl, pos } = parseFlags(a);
    if (pos.length < 2) throw 'mv: missing destination file operand';
    const src = resolvePath(pos[0]), dst = resolvePath(pos[1]);
    if (!(src in FS)) throw `mv: '${pos[0]}': No such file or directory`;
    FS[dst] = FS[src]; delete FS[src];
    if (fl.has('v')) return `renamed '${pos[0]}' -> '${pos[1]}'`;
  });

def('chmod','change file permissions','chmod <mode> <file...>',
  'Changes file permissions.\n  Supports +x  -x  777  755  644  etc.\nAfter chmod +x linpeas.sh → run with ./linpeas.sh',
  a => {
    if (a.length < 2) throw 'chmod: missing operand';
    const mode = a[0];
    for (const f of a.slice(1)) {
      const p = resolvePath(f);
      if (!exists(p)) throw `chmod: cannot access '${f}': No such file or directory`;
      if (mode === '+x' || mode === '777' || mode === '755') EXE.add(p);
      else if (mode === '-x') EXE.delete(p);
    }
  });

def('chown','change file owner','chown <user>[:<group>] <file...>',
  'Changes file ownership. Requires root.',
  (a) => { if (!S.root) throw `chown: changing ownership of '${a[1]||''}': Operation not permitted`; });

def('stat','display file status','stat [-L] <file...>',
  'Shows detailed file metadata including permissions, inode, timestamps.',
  a => {
    if (!a[0]) throw 'stat: missing operand';
    const p = resolvePath(a[0]);
    if (!exists(p)) throw `stat: cannot statx '${a[0]}': No such file or directory`;
    const isD = isDir(p);
    const sz = isD ? 4096 : (FS[p]||'').length;
    return `  File: ${a[0]}
  Size: ${sz}\t\tBlocks: ${Math.max(8,sz>>9)}\t IO Block: 4096   ${isD?'directory':'regular file'}
Device: 801h/2049d\tInode: ${rnd(100000,900000)}\tLinks: 1
Access: (${isD?'0755/drwxr-xr-x':'0644/-rw-r--r--'})  Uid: ( ${S.root?'0/    root':'1000/   kerem'})   Gid: ( ${S.root?'0/    root':'1000/   kerem'})
Access: 2026-11-11 00:00:00.000000000 +0000
Modify: 2026-11-11 00:00:00.000000000 +0000
Change: 2026-11-11 00:00:00.000000000 +0000
 Birth: 2026-11-11 00:00:00.000000000 +0000`;
  });

def('file','determine file type','file <file...>',
  'Reports the type of each file.',
  a => {
    if (!a[0]) throw 'file: missing operand';
    const p = resolvePath(a[0]);
    if (isDir(p) && !(p in FS)) return `${a[0]}: directory`;
    if (!(p in FS)) throw `file: ${a[0]}: No such file or directory`;
    const c = FS[p];
    if (c.startsWith('-----BEGIN')) return `${a[0]}: PEM certificate`;
    if (c.startsWith('#!/bin/bash')) return `${a[0]}: Bourne-Again shell script, ASCII text executable`;
    if (c.startsWith('\x7fELF')) return `${a[0]}: ELF 64-bit LSB pie executable, x86-64, dynamically linked`;
    if (c.startsWith('[binary')) return `${a[0]}: data`;
    return `${a[0]}: ASCII text`;
  });

def('find','search for files','find [path] [-name PAT] [-iname PAT] [-type f|d] [-user U] [-perm MODE] [-maxdepth N]',
  `Recursively searches directory tree.\n  -name glob  -iname case-insensitive  -type f/d/l\n  -perm /4000  SUID files  -user NAME  -maxdepth N\n  -exec CMD {} ;  (output only)\nExamples:\n  find / -name "*.txt" -type f\n  find / -perm /4000 -type f 2>/dev/null\n  find /etc -name "*.conf" -type f\n  find . -name "*.sh" -exec cat {} ;`,
  a => {
    const start = (a[0] && !a[0].startsWith('-')) ? resolvePath(a[0]) : S.cwd;
    const nameIdx = a.indexOf('-name');   const namePat  = nameIdx  >= 0 ? a[nameIdx+1]  : null;
    const inameIdx= a.indexOf('-iname');  const inamePat = inameIdx >= 0 ? a[inameIdx+1] : null;
    const typeIdx = a.indexOf('-type');   const typeF    = typeIdx  >= 0 ? a[typeIdx+1]  : null;
    const permIdx = a.indexOf('-perm');   const permF    = permIdx  >= 0 ? a[permIdx+1]  : null;
    const userIdx = a.indexOf('-user');   const userF    = userIdx  >= 0 ? a[userIdx+1]  : null;
    if (permF && (permF === '/4000' || permF === '-4000'))
      return ['/usr/bin/sudo','/usr/bin/su','/usr/bin/passwd','/usr/bin/newgrp','/usr/bin/gpasswd'].join('\n');
    const all = Object.keys(FS).filter(p => p.startsWith(start));
    return all.filter(p => {
      const base = p.split('/').pop();
      if (namePat  && !new RegExp('^'+namePat .replace(/\*/g,'.*').replace(/\?/g,'.') +'$').test(base)) return false;
      if (inamePat && !new RegExp('^'+inamePat.replace(/\*/g,'.*').replace(/\?/g,'.') +'$','i').test(base)) return false;
      if (typeF === 'f' && isDir(p)) return false;
      if (typeF === 'd' && !isDir(p)) return false;
      if (userF && userF !== 'root' && userF !== 'kerem') return false;
      return true;
    }).join('\n');
  });

def('which','locate command','which <command...>',
  'Prints full path of command if it exists.',
  a => a.map(x => CMD[x] ? `/usr/bin/${x}` : `which: no ${x} in (/usr/local/bin:/usr/bin:/bin)`).join('\n'));

def('type','show command type','type <name...>',
  'Shows whether name is a shell builtin, alias, or file.',
  a => a.map(x =>
    S.aliases[x] ? `${x} is aliased to '${S.aliases[x]}'` :
    S.aliases[x] ? `${x} is aliased to '${S.aliases[x]}'` :
    CMD[x] ? `${x} is /usr/bin/${x}` :
    `bash: type: ${x}: not found`).join('\n'));

def('alias','manage aliases','alias [name[=value]]',
  'Without args: list all. With name=value: define alias.',
  a => {
    if (!a.length) return Object.entries(S.aliases).map(([k,v]) => `alias ${k}='${v}'`).join('\n');
    for (const x of a) {
      const eq = x.indexOf('=');
      if (eq > 0) S.aliases[x.slice(0,eq)] = x.slice(eq+1).replace(/^['"]|['"]$/g,'');
    }
  });

def('unalias','remove alias','unalias <name...>',
  'Removes defined aliases.',
  a => { for (const x of a) delete S.aliases[x]; });

def('export','set environment variable','export [NAME=VALUE]',
  'Sets or displays exported variables.',
  a => a.length ? '' : [
    `declare -x HOME="${HOME}"`, `declare -x USER="${S.user}"`,
    `declare -x SHELL="/bin/bash"`, `declare -x PATH="/usr/local/bin:/usr/bin:/bin"`,
    `declare -x TERM="xterm-256color"`, `declare -x LANG="en_US.UTF-8"`,
    `declare -x SHLVL="1"`, `declare -x PWD="${S.cwd}"`,
  ].join('\n'));

def('env','print environment','env','Prints all environment variables.',
  () => [
    `HOME=${HOME}`, `USER=${S.user}`, `SHELL=/bin/bash`,
    `PWD=${S.cwd}`, `PATH=/usr/local/bin:/usr/bin:/bin`,
    `TERM=xterm-256color`, `LANG=en_US.UTF-8`, `SHLVL=1`,
  ].join('\n'));

def('printenv','print env variable','printenv [NAME]',
  'Prints specific or all environment variables.',
  a => a[0] ? ({HOME,USER:S.user,SHELL:'/bin/bash',PWD:S.cwd,TERM:'xterm-256color',LANG:'en_US.UTF-8'}[a[0]]||'') : CMD.env.fn([],{}));

def('unset','unset variable','unset <name...>','Unsets variables.', () => '');

/* ── text processing ───────────────────────────────────────────────────────── */
def('grep','search patterns in files','grep [-i] [-v] [-n] [-c] [-r] [-E] [-F] [-l] [-w] [-A N] [-B N] <pattern> [file...]',
  `Pattern search in files or stdin.\n  -i ignore case  -v invert  -n line numbers  -c count matches\n  -r recursive  -E extended regex  -F fixed string\n  -l filenames only  -w whole word  -A N after  -B N before\nExample:\n  grep -i "easy" thm_rooms.csv\n  grep -rn "password" /etc/\n  cat /etc/passwd | grep -v nologin | cut -d: -f1`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    if (!pos.length) throw 'grep: missing pattern or file';
    const pat = pos[0]; const files = pos.slice(1);
    let re;
    try {
      const body = fl.has('w') ? `\\b${pat}\\b` : pat;
      re = new RegExp(body, fl.has('i') ? 'i' : '');
    } catch(e) { throw `grep: invalid regex: ${e.message}`; }
    const input = files.length ? srcText(files, ctx) : (ctx.stdin ?? '');
    const rows = lns(input)
      .map((t,i) => [i+1, t])
      .filter(([,t]) => re.test(t) !== fl.has('v'));
    if (fl.has('c')) return String(rows.length);
    if (fl.has('l')) return files[0] || '-';
    return rows.map(([i,t]) => (fl.has('n') ? `${i}:` : '') + t).join('\n');
  });

def('sort','sort lines','sort [-r] [-n] [-u] [-k N] [-t SEP] [file...]',
  `-r reverse  -n numeric  -u unique  -k N field  -t SEP delimiter\nExample: sort -t, -k3 thm_rooms.csv`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const sortInput = pos.length ? srcText(pos, ctx) : (ctx.stdin ?? '');
    let ls = lns(sortInput);
    const kIdx = a.indexOf('-k'); const k = kIdx >= 0 ? +a[kIdx+1]-1 : 0;
    const tIdx = a.indexOf('-t'); const sep = tIdx >= 0 ? a[tIdx+1] : /\s+/;
    ls.sort((x, y) => {
      const xv = x.split(sep)[k]||x, yv = y.split(sep)[k]||y;
      return fl.has('n') ? (parseFloat(xv)-parseFloat(yv)) : xv.localeCompare(yv);
    });
    if (fl.has('r')) ls.reverse();
    if (fl.has('u')) ls = ls.filter((v,i,a) => i===0 || v!==a[i-1]);
    return ls.join('\n');
  });

def('uniq','remove duplicate lines','uniq [-c] [-d] [-u] [file...]',
  `-c prefix count  -d only duplicates  -u only unique\nUsually used after sort: sort file | uniq -c | sort -rn`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const uniqInput = pos.length ? srcText(pos, ctx) : (ctx.stdin ?? '');
    const o = [];
    for (const l of lns(uniqInput)) {
      const q = o.at(-1);
      q && q[0] === l ? q[1]++ : o.push([l, 1]);
    }
    if (fl.has('d')) return o.filter(([,n])=>n>1).map(([l,n])=>(fl.has('c')?String(n).padStart(4)+' ':'')+l).join('\n');
    if (fl.has('u')) return o.filter(([,n])=>n===1).map(([l])=>l).join('\n');
    return o.map(([l,n]) => (fl.has('c') ? String(n).padStart(4)+' ' : '') + l).join('\n');
  });

def('cut','select fields or characters','cut -d<delim> -f<list> | -b<list> | -c<list> [file...]',
  `Select portions of each line.\n  -d delim  -f fields (1-based, comma-sep)  -b bytes  -c chars\nExample:\n  cut -d: -f1,7 /etc/passwd\n  cut -d, -f2,3 thm_rooms.csv\n  cut -b1-5 file`,
  (a, ctx) => {
    let d = '\t', fs = [1]; const rest = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i].startsWith('-d')) d = a[i].length > 2 ? a[i].slice(2) : a[++i];
      else if (a[i].startsWith('-f')) fs = (a[i].length > 2 ? a[i].slice(2) : a[++i]).split(',').map(Number);
      else if (!a[i].startsWith('-')) rest.push(a[i]);
    }
    const cutInput = rest.length ? srcText(rest, ctx) : (ctx.stdin ?? '');
    return lns(cutInput).map(l => {
      const p = l.split(d);
      return fs.map(i => p[i-1] ?? '').join(d);
    }).join('\n');
  });

def('tr','translate/delete characters','tr [-d] [-s] [-c] SET1 [SET2]',
  `Translate or delete characters.\n  -d delete SET1 chars  -s squeeze repeats  -c complement\nSets support ranges: a-z A-Z 0-9.\nExample:\n  echo "Hello" | tr a-z A-Z\n  cat file | tr -d "\\n"\n  echo "aabbcc" | tr -s a-z`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const s1 = pos[0]||'', s2 = pos[1]||'';
    let txt = srcText([], ctx);
    const expand = s => {
      let r = '';
      for (let i = 0; i < s.length; i++) {
        if (s[i+1] === '-' && s[i+2]) {
          const a_ = s.charCodeAt(i), b_ = s.charCodeAt(i+2);
          for (let c_ = a_; c_ <= b_; c_++) r += String.fromCharCode(c_);
          i += 2;
        } else r += s[i];
      }
      return r;
    };
    if (fl.has('d')) { const del = new Set(expand(s1)); return txt.split('').filter(c=>!del.has(c)).join(''); }
    if (!s2) return txt;
    const e1 = expand(s1), e2 = expand(s2);
    txt = txt.split('').map(c => { const i = e1.indexOf(c); return i>=0 ? (e2[Math.min(i,e2.length-1)]||c) : c; }).join('');
    if (fl.has('s')) {
      const sq = new Set(e2); let res = [];
      for (const c of txt) { if (res.length && res.at(-1)===c && sq.has(c)) continue; res.push(c); }
      return res.join('');
    }
    return txt;
  });

def('sed','stream editor','sed [-n] [-e SCRIPT] [-E] [SCRIPT] [file...]',
  `Stream editor — filter and transform text.\nScript commands:\n  s/pat/repl/[g][i]  — substitute\n  [addr]d            — delete line\n  [addr]p            — print (with -n: only matching)\n  [addr]q            — quit\nAddress: N  N,M  /regex/\nExamples:\n  sed 's/easy/HARD/' thm_rooms.csv\n  sed -n '2,4p' thm_rooms.csv\n  sed '/nologin/d' /etc/passwd\n  sed 's/\\(.*\\):\\(.*\\)/\\2:\\1/' file`,
  (a, ctx) => {
    let quiet = false; const scripts = [], rest = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-n') quiet = true;
      else if (a[i] === '-e') scripts.push(a[++i]);
      else if (a[i] === '-E' || a[i] === '-r') {}
      else if (!a[i].startsWith('-')) rest.push(a[i]);
      else if (a[i].length > 2 && a[i][1] === 'e') scripts.push(a[i].slice(2));
    }
    if (!scripts.length) scripts.push(rest.shift());
    const script = scripts.join('\n');
    const sedInput = rest.length ? srcText(rest, ctx) : (ctx.stdin ?? '');
    const out = [];
    lns(sedInput).forEach((line, idx) => {
      const nr = idx + 1;
      let del = false, pr = false;
      for (const s of script.split('\n')) {
        if (!s.trim()) continue;
        const am = s.match(/^(?:(\d+)(?:,(\d+))?|\/([^/]*)\/)?(.*)$/);
        if (!am) continue;
        const ok = am[3] !== undefined
          ? new RegExp(am[3]).test(line)
          : am[1] ? (am[2] ? nr>=+am[1] && nr<=+am[2] : nr===+am[1]) : true;
        if (!ok) continue;
        const cmd = am[4].trim();
        if (cmd === 'd') { del = true; break; }
        if (cmd === 'p') { pr = true; continue; }
        if (cmd === 'q') { if (!quiet) out.push(line); return; }
        const sm = cmd.match(/^s(.)(.*?)\1(.*?)\1([gi]*)$/);
        if (!sm) continue;
        line = line.replace(
          new RegExp(sm[2], sm[4]),
          (m, ...g) => sm[3].replace(/\\(\d)|&/g, (x,d) => d ? (g[+d-1]??'') : m)
        );
      }
      if (del) return;
      if (pr) out.push(line);
      if (!quiet) out.push(line);
    });
    return out.join('\n');
  });

def('awk','pattern scanning language','awk [-F SEP] [-v var=val] \'[pattern]{action}\' [file...]',
  `Pattern scanning and text processing language.
Fields: $0=whole line  $1..$NF  NR=line#  NF=field count
Patterns: /re/ NR==n $1=="val" $2>100 $3~/pat/ BEGIN END
Actions:  print  printf  s+=$2  gsub(re,str)  next
Builtins: length substr split gsub sub toupper tolower int
Examples:
  awk -F: '{print $1,$7}' /etc/passwd
  awk -F, '$3=="easy" {print $1}' thm_rooms.csv
  awk -F, 'NR>1 {s+=$2} END{print s}' thm_rooms.csv
  awk '{print NR": "$0}' file
  awk 'NR==1' file
  awk '/regex/' file`,
  (a, ctx) => {
    // ── parse flags ───────────────────────────────────────────────────────
    let FS_sep = null;
    while (a.length && a[0] !== '--' && a[0].startsWith('-')) {
      const f = a.shift();
      if (f === '-F' || f === '--field-separator') { FS_sep = a.shift(); }
      else if (f.startsWith('-F'))                 { FS_sep = f.slice(2); }
      else if (f === '-v')                         { a.shift(); } // ignore for now
      else if (f.startsWith('-v'))                 { /* ignore */ }
    }
    if (a[0] === '--') a.shift();
    if (FS_sep === '\\t') FS_sep = '\t';
    const prog = (a.shift() || '').trim();
    if (!prog) throw 'awk: no program specified';

    const rawInput = a.length ? srcText(a, ctx) : (ctx.stdin ?? '');
    const rawLines = rawInput.split('\n');
    if (rawLines.at(-1) === '') rawLines.pop();

    // ── helpers ───────────────────────────────────────────────────────────
    const toNum  = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
    const toStr  = v => v === null || v === undefined ? '' : String(v);
    const isTruthy = v => typeof v === 'number' ? v !== 0 : v !== '' && v !== '0';

    const splitLine = line => {
      if (FS_sep === null || FS_sep === ' ')
        return ['', ...(line.trim() ? line.trim().split(/\s+/) : [])];
      return ['', ...line.split(FS_sep)];
    };

    // mutable state
    let   curFields = [''];
    const vars      = { NR:0, NF:0, FS: FS_sep??' ', OFS:' ', ORS:'\n', RS:'\n', SUBSEP:'' };
    const arrs      = {};
    const out       = [];

    const getField = i => {
      if (i < 0) return '';
      if (i === 0) return curFields[0] || '';
      return curFields[i] ?? '';
    };

    const getVar = name => {
      if (name === 'NR')  return vars.NR;
      if (name === 'NF')  return curFields.length - 1;
      if (name === '$NF') return getField(curFields.length - 1);
      const fm = name.match(/^\$(\d+)$/);
      if (fm) return getField(+fm[1]);
      if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
      return '';
    };

    const setVar = (name, val) => {
      if (name === '$0') { curFields[0] = toStr(val); return; }
      const fm = name.match(/^\$(\d+)$/);
      if (fm) { curFields[+fm[1]] = toStr(val); return; }
      vars[name] = val;
    };

    // ── expression evaluator (single token or function call) ─────────────
    const evalToken = t => {
      t = t.trim();
      if (!t) return '';
      // mixed quoted + unquoted parts => concatenation, e.g. NR": "$0
      if (t.includes('"') && !/^"[^"]*"$/.test(t)) {
        const toks = []; let buf = '', inQQ = false;
        for (const c of t) {
          if (c === '"') {
            if (inQQ) { toks.push({q:true, v:buf}); buf = ''; inQQ = false; }
            else { if (buf.trim()) toks.push({q:false, v:buf.trim()}); buf = ''; inQQ = true; }
          } else buf += c;
        }
        if (buf.trim()) toks.push({q:false, v:buf.trim()});
        return toks.map(tk => tk.q ? tk.v : toStr(evalToken(tk.v))).join('');
      }
      // string literal
      if (t.startsWith('"') && t.endsWith('"')) return t.slice(1,-1);
      // number literal
      if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(t)) return parseFloat(t);
      // field: $0 $1 $NF $2 etc
      if (t.startsWith('$')) {
        const inner = t.slice(1);
        if (inner === 'NF') return getField(curFields.length-1);
        const n = parseInt(inner);
        if (!isNaN(n)) return getField(n);
        return getField(toNum(getVar(inner)));
      }
      // builtin functions
      const fnm = t.match(/^(\w+)\(([^)]*)\)$/);
      if (fnm) {
        const [, fn, argStr] = fnm;
        const fargs = argStr.trim() ? argStr.split(',').map(evalToken) : [];
        const s0 = toStr(fargs[0] ?? getField(0));
        if (fn === 'toupper') return s0.toUpperCase();
        if (fn === 'tolower') return s0.toLowerCase();
        if (fn === 'length')  return fargs.length ? s0.length : getField(0).length;
        if (fn === 'int')     return Math.trunc(toNum(fargs[0]??0));
        if (fn === 'sqrt')    return Math.sqrt(toNum(fargs[0]??0));
        if (fn === 'substr') {
          const str=s0, start=toNum(fargs[1]??1)-1, len=fargs[2]!=null?toNum(fargs[2]):undefined;
          return len != null ? str.slice(Math.max(start,0), Math.max(start,0)+len) : str.slice(Math.max(start,0));
        }
        if (fn === 'index')   return toStr(fargs[0]).indexOf(toStr(fargs[1])) + 1;
        if (fn === 'split') {
          const str=s0, sep=fargs[1]??FS_sep??' ';
          const parts = str.split(sep);
          if (fargs[0] && t.includes(',')) arrs[toStr(fargs[0])] = parts; // approx
          return parts.length;
        }
        if (fn === 'gsub') {
          const re_ = new RegExp(toStr(fargs[0]).replace(/^\/|\/$/g,''),'g');
          const repl = toStr(fargs[1] ?? '');
          curFields[0] = curFields[0].replace(re_, repl);
          return 0;
        }
        if (fn === 'sub') {
          const re_ = new RegExp(toStr(fargs[0]).replace(/^\/|\/$/g,''));
          const repl = toStr(fargs[1] ?? '');
          curFields[0] = curFields[0].replace(re_, repl);
          return 0;
        }
        if (fn === 'sprintf') {
          const fmt = toStr(fargs[0]);
          let fi=1;
          return fmt.replace(/%([sdifg])/g,(_,c)=>{const v=fargs[fi++]??'';return c==='d'||c==='i'?Math.trunc(toNum(v)):c==='f'||c==='g'?(+toNum(v)).toFixed(c==='g'?6:2):toStr(v);});
        }
        if (fn === 'match') {
          const re_=new RegExp(toStr(fargs[1]).replace(/^\/|\/$/g,''));
          const m=s0.match(re_);
          vars.RSTART = m ? s0.indexOf(m[0])+1 : 0;
          vars.RLENGTH = m ? m[0].length : -1;
          return vars.RSTART;
        }
        if (fn === 'print') { out.push(toStr(fargs.join(vars.OFS))); return ''; }
        return t; // unknown fn — return as-is
      }
      // known vars
      return getVar(t);
    };

    // ── arithmetic expression evaluator ──────────────────────────────────
    // Handles: a+b a-b a*b a/b a%b a^b unary- unary+
    // For simplicity: tokenise and evaluate left-to-right respecting precedence
    const evalExpr = expr => {
      expr = expr.trim();
      if (!expr) return '';
      // string concat via space (awk-style): only if no operators between words
      // We'll handle the common patterns:
      // 1. Simple token (no operators): just evalToken
      // 2. Binary: LHS OP RHS
      // 3. String concat (space between tokens)
      
      // Try to find a binary operator not inside () or "" 
      // scan right-to-left for lowest precedence (+, -)
      const findOp = (ops) => {
        let depth=0, inQ=false;
        for (let i=expr.length-1; i>=1; i--) {
          const c=expr[i];
          if (c===')') depth++;
          else if (c==='(') depth--;
          else if (c==='"') inQ=!inQ;
          if (depth===0 && !inQ && ops.includes(c) && expr[i-1]!=='\\') {
            // make sure it's a binary op (not unary at start)
            if (c==='-'||c==='+') {
              const before=expr.slice(0,i).trim();
              if (!before || /[+\-*\/%(,]$/.test(before)) continue;
            }
            return i;
          }
        }
        return -1;
      };
      
      // concat: "foo" bar → string concat (no op between adjacent tokens separated by space)
      // detect: contains space and no binary op chars
      
      // try +/-  then */ then ^ 
      let idx;
      idx = findOp(['+','-']);
      if (idx > 0) {
        const L=toNum(evalExpr(expr.slice(0,idx))), R=toNum(evalExpr(expr.slice(idx+1)));
        return expr[idx]==='+' ? L+R : L-R;
      }
      idx = findOp(['*','/','%']);
      if (idx > 0) {
        const L=toNum(evalExpr(expr.slice(0,idx))), R=toNum(evalExpr(expr.slice(idx+1)));
        if (expr[idx]==='*') return L*R;
        if (expr[idx]==='/') return R?L/R:0;
        return R ? L%R : 0;
      }
      idx = findOp(['^']);
      if (idx > 0) {
        return Math.pow(toNum(evalExpr(expr.slice(0,idx))), toNum(evalExpr(expr.slice(idx+1))));
      }
      // grouped: (expr)
      if (expr.startsWith('(') && expr.endsWith(')')) return evalExpr(expr.slice(1,-1));
      // unary minus
      if (expr.startsWith('-')) return -toNum(evalExpr(expr.slice(1)));
      // string concatenation: split on spaces NOT inside quotes/parens
      {
        const toks=[];
        let cur='', depth2=0, inQ2=false;
        for (let i=0;i<expr.length;i++) {
          const c=expr[i];
          if (c==='"') inQ2=!inQ2;
          if (c==='(') depth2++;
          if (c===')') depth2--;
          if (c===' '&&!inQ2&&depth2===0) { if(cur.trim()) toks.push(cur.trim()); cur=''; }
          else cur+=c;
        }
        if (cur.trim()) toks.push(cur.trim());
        if (toks.length > 1) return toks.map(evalToken).map(toStr).join('');
      }
      return evalToken(expr);
    };

    // ── condition evaluator ───────────────────────────────────────────────
    const evalCond = cond => {
      cond = cond.trim();
      if (!cond) return true;
      if (cond.startsWith('!') && !cond.startsWith('!=')) return !isTruthy(evalCond(cond.slice(1)));
      // AND / OR (left-to-right)
      if (cond.includes('&&')) { const p=cond.indexOf('&&'); return evalCond(cond.slice(0,p)) && evalCond(cond.slice(p+2)); }
      if (cond.includes('||')) { const p=cond.indexOf('||'); return evalCond(cond.slice(0,p)) || evalCond(cond.slice(p+2)); }
      // regex: /pat/
      if (/^\/.*\/$/.test(cond)) return new RegExp(cond.slice(1,-1)).test(getField(0));
      // comparison
      const cm = cond.match(/^(.+?)\s*(~|!~|==|!=|>=|<=|>|<)\s*(.+)$/);
      if (cm) {
        const lv = evalExpr(cm[1].trim());
        let   rv = cm[3].trim();
        const op = cm[2];
        if (op==='~')  { const r=rv.replace(/^\/|\/$/g,''); return  new RegExp(r).test(toStr(lv)); }
        if (op==='!~') { const r=rv.replace(/^\/|\/$/g,''); return !new RegExp(r).test(toStr(lv)); }
        // evaluate rhs as expression too
        const rvVal = evalExpr(rv);
        const ln=parseFloat(lv), rn=parseFloat(rvVal), useNum=!isNaN(ln)&&!isNaN(rn);
        const x=useNum?ln:toStr(lv), y=useNum?rn:toStr(rvVal);
        return {'==':x==y,'!=':x!=y,'>=':x>=y,'<=':x<=y,'>':x>y,'<':x<y}[op] ?? false;
      }
      // single value: truthy check
      return isTruthy(evalExpr(cond));
    };

    // ── print argument parser ────────────────────────────────────────────
    // "NR, $2"       → ["NR", "$2"]  (OFS-joined)
    // "NR\": \"$0"   → one concat token
    // "$1 OFS $2"    → one concat expression
    const parsePrintArgs = body => {
      const parts = [];
      let cur='', depth2=0, inQ2=false;
      for (const c of body) {
        if (c==='"') inQ2=!inQ2;
        if (!inQ2) { if(c==='(') depth2++; if(c===')') depth2--; }
        if (c===',' && !inQ2 && depth2===0) { parts.push(cur.trim()); cur=''; }
        else cur+=c;
      }
      if (cur.trim()) parts.push(cur.trim());
      return parts;
    };

    // ── statement executor ───────────────────────────────────────────────
    const execStmt = stmt => {
      stmt = stmt.trim();
      if (!stmt) return;
      // print / printf
      if (stmt.startsWith('printf')) {
        const m=stmt.match(/^printf\s+"([^"]*)"\s*,?\s*(.*)/);
        if (m) {
          let fi=0;
          const fargs=m[2].split(',').map(x=>evalExpr(x.trim()));
          const s=m[1].replace(/\\n/g,'\n').replace(/\\t/g,'\t').replace(/%([sd])/g,()=>toStr(fargs[fi++]??''));
          out.push(s);
        }
        return;
      }
      if (stmt.startsWith('print')) {
        const body=stmt.slice(5).trim();
        if (!body) { out.push(getField(0)); return; }
        const parts=parsePrintArgs(body);
        out.push(parts.map(p=>toStr(evalExpr(p))).join(toStr(vars.OFS)));
        return;
      }
      // next / break / continue
      if (stmt === 'next') throw '__NEXT__';
      if (stmt === 'exit') throw '__EXIT__';
      // augmented assignment: s += $2  or  x -= 1  etc.
      {
        const m = stmt.match(/^(\$?\w+)\s*([+\-*\/])=\s*(.+)$/);
        if (m) {
          const cur2 = toNum(toStr(getVar(m[1])));
          const rval = toNum(toStr(evalExpr(m[3])));
          const op   = m[2];
          const res  = op==='+'?cur2+rval:op==='-'?cur2-rval:op==='*'?cur2*rval:rval?cur2/rval:0;
          setVar(m[1], res);
          return;
        }
      }
      // simple assignment: x = expr
      {
        const m = stmt.match(/^(\$?\w+)\s*=\s*(.+)$/);
        if (m && !m[1].startsWith('$') || (m && /^\$\d+$/.test(m[1]))) {
          if (m) { setVar(m[1], evalExpr(m[2])); return; }
        }
      }
      // increment / decrement: n++  n--  ++n  --n
      {
        const ppM = stmt.match(/^(\$?\w+)\+\+$/) || stmt.match(/^\+\+(\$?\w+)$/);
        const mmM = stmt.match(/^(\$?\w+)--$/)   || stmt.match(/^--(\$?\w+)$/);
        if (ppM) { setVar(ppM[1], toNum(toStr(getVar(ppM[1]))) + 1); return; }
        if (mmM) { setVar(mmM[1], toNum(toStr(getVar(mmM[1]))) - 1); return; }
      }
      // gsub(/re/, "str") — handled via evalToken
      {
        const m=stmt.match(/^gsub\(\/([^/]+)\/,\s*"([^"]*)"\)/);
        if (m) { curFields[0]=curFields[0].replace(new RegExp(m[1],'g'),m[2]); return; }
      }
      // function call (side effects): toupper() length() etc — just eval
      evalToken(stmt);
    };

    const execBody = body => {
      const stmts = body.split(/[;\n]/).map(s=>s.trim()).filter(Boolean);
      for (const stmt of stmts) {
        try { execStmt(stmt); }
        catch(e) { if(e==='__NEXT__'||e==='__EXIT__') throw e; }
      }
    };

    // ── program parser ────────────────────────────────────────────────────
    const parseRules = prog => {
      const rules = [];
      let i=0;
      while (i < prog.length) {
        while (i<prog.length && /\s/.test(prog[i])) i++;
        if (i>=prog.length) break;
        const bracePos = prog.indexOf('{', i);
        if (bracePos < 0) { rules.push({pat:prog.slice(i).trim(), body:'print'}); break; }
        const pat = prog.slice(i, bracePos).trim();
        // find matching }
        let d=0, j=bracePos;
        while (j<prog.length) { if(prog[j]==='{')d++; else if(prog[j]==='}'){d--;if(d===0)break;} j++; }
        const body = prog.slice(bracePos+1, j).trim();
        rules.push({pat, body});
        i = j+1;
      }
      return rules;
    };

    const rules = parseRules(prog);

    // ── run BEGIN ─────────────────────────────────────────────────────────
    for (const r of rules) {
      if (r.pat === 'BEGIN') try { execBody(r.body); } catch(e) { if(e!=='__NEXT__') throw e; }
    }

    // ── process lines ─────────────────────────────────────────────────────
    for (let li=0; li<rawLines.length; li++) {
      const line = rawLines[li];
      vars.NR = li+1;
      curFields = splitLine(line);
      curFields[0] = line; // $0 = full line
      vars.NF = curFields.length-1;
      let doExit = false;
      for (const r of rules) {
        if (r.pat === 'BEGIN' || r.pat === 'END') continue;
        let hit = false;
        try { hit = evalCond(r.pat); } catch {}
        if (hit) {
          try { execBody(r.body); }
          catch(e) {
            if (e === '__NEXT__') break;
            if (e === '__EXIT__') { doExit = true; break; }
          }
        }
      }
      if (doExit) break;
    }

    // ── run END ───────────────────────────────────────────────────────────
    for (const r of rules) {
      if (r.pat === 'END') try { execBody(r.body); } catch(e) { if(e!=='__NEXT__') throw e; }
    }

    return out.join('\n');
  });
def('xargs','build commands from stdin','xargs [-I{}] [-n N] [-0] [command...]',
  `Reads items from stdin and runs command for each.\n  -I{} replace string  -n N max args per run  -0 null-delimited\nExample:\n  find . -name "*.sh" | xargs chmod +x\n  echo "one two three" | xargs -n1 echo\n  find / -name "*.txt" | xargs grep "TODO"`,
  (a, ctx) => {
    let repl = null, n_ = null; const rest = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-I' && i+1 < a.length) repl = a[++i];
      else if (a[i].startsWith('-I') && a[i].length > 2) repl = a[i].slice(2);
      else if (a[i] === '-n' && i+1 < a.length) n_ = +a[++i];
      else if (!a[i].startsWith('-')) rest.push(a[i]);
    }
    const cmd = rest[0] || 'echo';
    const items = (ctx.stdin||'').trim().split(/\s+/).filter(Boolean);
    if (!items.length) return '';
    if (CMD[cmd]) {
      return items.map(it => {
        try { return CMD[cmd].fn([repl?repl.replace('{}',it):it],{stdin:'',root:S.root}) || ''; }
        catch(e) { return String(e); }
      }).join('\n');
    }
    return items.join('\n');
  });

def('tee','read stdin, write to file and stdout','tee [-a] <file...>',
  'Reads stdin and writes to stdout and files.\n  -a  append instead of overwrite',
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const t = ctx.stdin || '';
    for (const f of pos) { const p = resolvePath(f); FS[p] = fl.has('a') ? (FS[p]||'') + t : t; }
    return t;
  });

def('diff','compare files','diff <file1> <file2>',
  'Shows line-by-line differences.',
  a => {
    if (a.length < 2) throw 'diff: missing file operand';
    const a_ = lns(readFile(a[0])), b_ = lns(readFile(a[1]));
    const out = [];
    b_.forEach((l,i) => { if (l !== a_[i]) out.push(`${i+1}c${i+1}\n< ${a_[i]??''}\n---\n> ${l}`); });
    return out.length ? out.join('\n') : '(files are identical)';
  });

def('nl','number lines','nl [-ba] [file...]','Adds line numbers to each line.',
  (a, ctx) => { let k=0; return lns(srcText(a.filter(x=>!x.startsWith('-')),ctx)).map(l=>l.trim()?`${++k}`.padStart(6)+'\t'+l:l).join('\n'); });

def('tac','reverse file line order','tac [file...]','Prints file lines in reverse order.',
  (a, ctx) => lns(srcText(a, ctx)).reverse().join('\n'));

def('rev','reverse character order','rev [file...]','Reverses characters on each line.',
  (a, ctx) => lns(srcText(a, ctx)).map(l=>[...l].reverse().join('')).join('\n'));

/* ── encoding/hashing ───────────────────────────────────────────────────────── */
def('base64','base64 encode/decode','base64 [-d] [-w N] [file...]',
  `-d decode  -w N wrap at N chars (0=no wrap)\nExample: echo hello | base64\n  cat ~/.ssh/id_rsa.pub | cut -d" " -f2 | base64 -d`,
  (a, ctx) => {
    const { fl, pos } = parseFlags(a);
    const t = srcText(pos, ctx);
    if (fl.has('d')) {
      try { return atob(t.replace(/\s/g,'')); } catch { throw 'base64: invalid input'; }
    }
    return btoa(unescape(encodeURIComponent(t)));
  });

def('sha256sum','compute SHA-256 checksum','sha256sum [file...]',
  'Computes SHA-256 hash. Requires HTTPS or localhost for WebCrypto.',
  async (a, ctx) => {
    const t = srcText(a, ctx);
    try {
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      return [...new Uint8Array(h)].map(b=>hex2(b)).join('') + '  ' + (a[0]||'-');
    } catch {
      // fallback simple hash
      let h = 0x811c9dc5n;
      for (const b of new TextEncoder().encode(t)) { h ^= BigInt(b); h = (h * 0x01000193n) & 0xFFFFFFFFn; }
      return h.toString(16).padStart(8,'0').repeat(8) + '  ' + (a[0]||'-');
    }
  });

def('sha1sum','compute SHA-1 checksum','sha1sum [file...]','Computes SHA-1 (deterministic simulation).',
  (a, ctx) => {
    const t = srcText(a, ctx); let h = 0x811c9dc5n;
    for (const b of new TextEncoder().encode(t)) { h ^= BigInt(b); h = (h * 0x01000193n) & 0xFFFFFFFFn; }
    return h.toString(16).padStart(8,'0').repeat(5) + '  ' + (a[0]||'-');
  });

def('md5sum','compute MD5 checksum','md5sum [file...]','Computes MD5 (deterministic simulation).',
  (a, ctx) => {
    const t = srcText(a, ctx); let h = 0x811c9dc5n;
    for (const b of new TextEncoder().encode(t)) { h ^= BigInt(b); h = (h * 0x01000193n) & 0xFFFFFFFFn; }
    return h.toString(16).padStart(8,'0').repeat(4) + '  ' + (a[0]||'-');
  });

def('sha512sum','compute SHA-512 checksum','sha512sum [file...]','Computes SHA-512 (simulated).',
  (a, ctx) => {
    const t = srcText(a, ctx); let h = 0x14650fb0479d4567n;
    for (const b of new TextEncoder().encode(t)) { h ^= BigInt(b); h = (h * 0x00000100000001b3n) & 0xFFFFFFFFFFFFFFFFn; }
    return h.toString(16).padStart(16,'0').repeat(8) + '  ' + (a[0]||'-');
  });

def('xxd','hexadecimal dump','xxd [-l N] [-s N] [-r] [file...]',
  `-l N  limit output  -s N  seek  -r  reverse (hex to bin)\nExample: xxd /etc/hostname\n  echo "hello" | xxd`,
  (a, ctx) => {
    const t = srcText(a.filter(x=>!x.startsWith('-')), ctx);
    const bytes = [...new TextEncoder().encode(t)];
    return bytes.reduce((out, _, i) => {
      if (i % 16 !== 0) return out;
      const row = bytes.slice(i, i+16);
      const hx = row.map(b => hex2(b)).join(' ');
      const asc = row.map(b => b>=32&&b<127?String.fromCharCode(b):'.').join('');
      return out + i.toString(16).padStart(8,'0') + ': ' + hx.padEnd(47) + '  ' + asc + '\n';
    }, '');
  });

def('strings','extract printable strings','strings [-n N] [file...]',
  'Extracts sequences of printable characters (default min 4).\n  -n N  minimum length',
  (a, ctx) => (srcText(a.filter(x=>!x.startsWith('-')), ctx).match(/[\x20-\x7e]{4,}/g)||[]).join('\n'));

def('od','octal dump','od [-x|-c|-d] [file...]',
  'Dumps file in octal/hex/char format.\n  -x hex  -c char  -d decimal',
  (a, ctx) => {
    const t = srcText(a.filter(x=>!x.startsWith('-')), ctx);
    const bytes = [...new TextEncoder().encode(t)];
    return bytes.reduce((o,_,i) => {
      if (i%16 !== 0) return o;
      const row = bytes.slice(i,i+16).map(b => a.includes('-x')?b.toString(16).padStart(4,'0'):b.toString(8).padStart(4,'0')).join(' ');
      return o + i.toString(8).padStart(7,'0') + ' ' + row + '\n';
    }, '');
  });

/* ── privileges ───────────────────────────────────────────────────────────── */

def('sudo','execute as root','sudo [-l] [-i] [-s] [-u user] <command> [args...]',
  `Runs command with root privileges (no password needed in this sandbox).
  sudo -l          list user privileges
  sudo -i / -s     interactive root shell (sets # prompt)
  sudo su          become root
  sudo cat /etc/shadow
  sudo ls /root
  sudo <any cmd>   run as root
⚠  sudo rm -rf /  — kernel panic easter egg`,
  async (a, ctx) => {
    if (!a.length) return manual('sudo');
    if (a[0] === '-l' || a[0] === '--list')
      return `Matching Defaults entries for ${S.user} on ${HOSTNAME}:
    env_reset, mail_badpass, secure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

User ${S.user} may run the following commands on ${HOSTNAME}:
    (ALL : ALL) ALL`;
    if (a[0] === '-V' || a[0] === '--version') return 'Sudo version 1.9.5p2';
    if (a[0] === '-k' || a[0] === '-K') { return ''; }
    // -i or -s → become root interactively
    if (a[0] === '-i' || a[0] === '-s') {
      S.root = true; S.user = 'root'; S.cwd = '/root'; setPrompt(); return '';
    }
    // skip -u <user> flag pair
    let cmd_args = [...a];
    if (cmd_args[0] === '-u') cmd_args = cmd_args.slice(2);
    if (!cmd_args.length) { S.root = true; S.user = 'root'; setPrompt(); return ''; }
    // 'sudo su' and 'sudo su -' → become root directly
    if (cmd_args[0] === 'su') {
      S.root = true; S.user = 'root';
      if (cmd_args.includes('-') || cmd_args.includes('-l')) S.cwd = '/root';
      setPrompt(); return '';
    }
    // run sub-command as root (save/restore user+root state)
    const prevRoot = S.root, prevUser = S.user;
    S.root = true; S.user = 'root';
    const result = await execLine(cmd_args.join(' '), { root: true });
    S.root = prevRoot; S.user = prevUser;
    // restore prompt only if we didn't enter an interactive mode
    if (!S.msfActive && !S.meterpreter && !S._mysql) setPrompt();
    return result;
  });

def('su','switch user','su [-] [user]',
  `Switch to another user.
  su              become root (requires sudo su in this sandbox)
  su root         same as above
  su - root       login shell as root (changes cwd to /root)
  su kerem        switch back to kerem
  sudo su         recommended way to become root
Leave root session: exit`,
  (a, ctx) => {
    const target = a.find(x => !x.startsWith('-')) || 'root';
    const loginShell = a.includes('-') || a.includes('-l') || a.includes('--login');
    if (target === 'root') {
      if (!S.root && !ctx?.root && !a.includes('--force')) {
        return 'su: Authentication failure\nHint: use "sudo su" to become root';
      }
      S.root = true; S.user = 'root';
      if (loginShell) S.cwd = '/root';
      setPrompt(); return '';
    }
    if (target === 'kerem' || target === S.user) {
      S.root = false; S.user = 'kerem'; S.cwd = S.cwd; setPrompt(); return '';
    }
    throw `su: user ${target} does not exist`;
  });

def('passwd','change password','passwd [user]',
  'Changes user password (simulated — always reports auth error).',

  a => `Changing password for ${a[0]||S.user}.\npasswd: Authentication token manipulation error\npasswd: password unchanged\n`);

/* ── process/system ───────────────────────────────────────────────────────── */
def('ps','process snapshot','ps [aux] [-ef] [-p PID] [-o cols]',
  `Shows running processes.\n  ps         current terminal\n  ps aux     all processes (BSD syntax)\n  ps -ef     full format\n  ps -p 1    specific PID\n  ps -o pid,user,cmd  custom output`,
  a => {
    const procs = [
      {pid:1,   user:'root',  tty:'?',    stat:'Ss', time:'00:00:01', cmd:'/sbin/init'},
      {pid:187, user:'root',  tty:'?',    stat:'Ss', time:'00:00:00', cmd:'/lib/systemd/systemd-journald'},
      {pid:238, user:'root',  tty:'?',    stat:'Ss', time:'00:00:00', cmd:'/usr/sbin/sshd -D'},
      {pid:267, user:'root',  tty:'?',    stat:'Ss', time:'00:00:00', cmd:'/usr/sbin/apache2 -k start'},
      {pid:301, user:'mysql', tty:'?',    stat:'Ssl',time:'00:04:12', cmd:'/usr/sbin/mariadbd'},
      {pid:rnd(2200,2800), user:'root',   tty:'?',    stat:'Ss', time:'00:00:00', cmd:`sshd: ${S.user} [priv]`},
      {pid:rnd(2900,3000), user:S.user,   tty:'pts/0',stat:'Ss', time:'00:00:00', cmd:'-bash'},
    ];
    const all = a.includes('aux') || a.includes('-ef') || a.includes('-e') || a.includes('-A');
    const full = a.includes('-f') || a.includes('f');
    const list = all ? procs : procs.filter(p=>p.tty!=='?');
    if (full) return `UID        PID PPID  C STIME TTY          TIME CMD\n`+
      list.map(p=>`${p.user.padEnd(8)} ${String(p.pid).padStart(7)}    1  0 Nov11 ${p.tty.padEnd(8)} ${p.time} ${p.cmd}`).join('\n');
    if (all) return `USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n`+
      list.map(p=>`${p.user.padEnd(8)} ${String(p.pid).padStart(7)}  0.0  0.1   8384   3148 ${p.tty.padEnd(8)} ${p.stat.padEnd(4)} 00:00   0:00 ${p.cmd}`).join('\n');
    return `  PID TTY          TIME CMD\n`+
      list.map(p=>`${String(p.pid).padStart(5)} ${p.tty.padEnd(8)} ${p.time} ${p.cmd}`).join('\n');
  });

def('top','interactive process viewer','top',
  'Displays dynamic real-time process table.',
  () => `top - ${new Date().toTimeString().slice(0,8)} up 3 days,  7:12,  1 user,  load average: 0.01, 0.05, 0.00
Tasks:  12 total,   1 running,  11 sleeping,   0 stopped,   0 zombie
%Cpu(s):  0.3 us,  0.2 sy,  0.0 ni, 99.4 id,  0.0 wa,  0.1 hi,  0.0 si
MiB Mem : 32768.0 total,  18432.0 free,   8192.0 used,   6144.0 buff/cache
MiB Swap:  2048.0 total,   2048.0 free,      0.0 used.  24576.0 avail Mem

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
      1 root      20   0  167560  11424   8196 S   0.0   0.0   0:01.24 init
    301 mysql     20   0 1735512 342100  18432 S   0.2   1.0   4:12.18 mariadbd
    267 root      20   0  276364  12388  10240 S   0.0   0.0   0:08.33 apache2
    238 root      20   0  221136   4616   3072 S   0.0   0.0   0:00.14 sshd`);

def('kill','send signal to process','kill [-l] [-SIGNAL] <pid...>',
  `Sends signal to process.\n  kill -l        list signals\n  kill -9 PID    force kill (SIGKILL)\n  kill -15 PID   terminate (SIGTERM)\n  kill -HUP PID  reload (SIGHUP)`,
  a => {
    if (a[0] === '-l') return `1) SIGHUP   2) SIGINT   3) SIGQUIT  4) SIGILL   5) SIGTRAP\n 6) SIGABRT  7) SIGBUS   8) SIGFPE   9) SIGKILL 10) SIGUSR1\n11) SIGSEGV 12) SIGUSR2 13) SIGPIPE 14) SIGALRM 15) SIGTERM`;
    return '';
  });

def('free','show memory usage','free [-h] [-m] [-g] [-t]',
  `-h human-readable  -m megabytes  -g gigabytes  -t show total\nData from /proc/meminfo.`,
  a => {
    const h = a.includes('-h');
    const f = v => h ? `${(v/1024/1024).toFixed(1)}Gi` : String(v);
    return `              total        used        free      shared  buff/cache   available\n` +
           `Mem:    ${f(32768000).padStart(12)} ${f(8192000).padStart(11)} ${f(18432000).padStart(11)} ${f(102400).padStart(11)} ${f(6144000).padStart(11)} ${f(24576000).padStart(11)}\n` +
           `Swap:   ${f(2097148).padStart(12)} ${f(0).padStart(11)} ${f(2097148).padStart(11)}`;
  });

def('df','disk space usage','df [-h] [-T] [-i] [path]',
  `-h human  -T type  -i inodes\nShows filesystem space usage.`,
  a => {
    const h = a.includes('-h'), T = a.includes('-T');
    const f = v => h ? `${v}G` : String(v*1024*1024);
    const hdr = `Filesystem${T?'     Type   ':'      '}1K-blocks    Used Available Use% Mounted on\n`;
    return hdr + [
      ['/dev/nvme0n1p2', 'ext4',   240, 68,  172, 28, '/'],
      ['tmpfs',          'tmpfs',   16,  0,   16,  0,  '/dev/shm'],
      ['/dev/nvme0n1p1', 'vfat',    1,   0,   1,   1,  '/boot'],
    ].map(r => `${r[0].padEnd(T||h?14:20)} ${T||h?r[1].padEnd(8):''}${f(r[2]).padStart(9)} ${f(r[3]).padStart(7)} ${f(r[4]).padStart(9)} ${String(r[5]).padStart(3)}% ${r[6]}`).join('\n');
  });

def('du','disk usage','du [-h] [-s] [-a] [-d N] [path]',
  `-h human  -s summarize  -a all  -d N max depth`,
  a => {
    const h = a.includes('-h');
    const f = v => h ? `${v}K` : String(v);
    const p = a.find(x=>!x.startsWith('-'))||'.';
    return `${f(42)}\t${p}`;
  });

def('uptime','system uptime','uptime [-p] [-s]',
  `-p pretty format  -s since boot timestamp\nData from /proc/uptime.`,
  a => {
    if (a.includes('-p')) return 'up 3 weeks, 2 days, 7 hours, 12 minutes';
    if (a.includes('-s')) return '2026-10-19 00:00:00';
    return ` ${new Date().toTimeString().slice(0,8)} up 3 days,  7:12,  1 user,  load average: 0.01, 0.05, 0.00`;
  });

def('w','who is logged on','w',
  'Shows logged-in users and what they are doing.',
  () => `${new Date().toTimeString().slice(0,8)} up 3 days,  7:12,  1 user,  load average: 0.01, 0.05, 0.00
USER     TTY      FROM             LOGIN@   IDLE JCPU   PCPU WHAT
${S.user.padEnd(8)} pts/0    192.168.1.1      00:00    0.00s  0.04s  0.00s bash`);

def('who','show logged in users','who [-H] [-b] [-a]',
  'Shows who is logged in.\n  -H headers  -b boot time  -a all',
  a => {
    if (a.includes('-b')) return `         system boot  2026-10-19 00:00`;
    return `${S.user}   pts/0  2026-11-11 00:00 (192.168.1.1)`;
  });

def('last','show login history','last [user]',
  'Shows history from /var/log/wtmp.',
  () => `${S.user}   pts/0   192.168.1.1   Wed Nov 11 00:00   still logged in
reboot   system boot  6.8.0-52-generic  Wed Oct 19 00:00 - still running

wtmp begins Wed Oct 19 00:00:00 2026`);

def('groups','show user groups','groups [user]',
  'Displays group memberships.',
  () => S.root ? 'root' : 'kerem sudo');

def('lscpu','display CPU info','lscpu',
  'Shows CPU architecture information.',
  () => `Architecture:         x86_64
CPU op-mode(s):       32-bit, 64-bit
Byte Order:           Little Endian
CPU(s):               16
On-line CPU(s) list:  0-15
Thread(s) per core:   2
Core(s) per socket:   8
Socket(s):            1
Vendor ID:            GenuineIntel
Model name:           Intel(R) Core(TM) i7-13700K @ 5.4GHz
CPU MHz:              5400.000
L3 cache:             30 MiB`);

def('lsblk','list block devices','lsblk [-f] [-m]',
  'Shows block device tree.',
  () => `NAME        MAJ:MIN RM   SIZE RO TYPE MOUNTPOINT
nvme0n1     259:0    0 238.5G  0 disk
├─nvme0n1p1 259:1    0   512M  0 part /boot
└─nvme0n1p2 259:2    0   238G  0 part /`);

def('mount','show mount points','mount',
  'Shows mounted filesystems.',
  () => `sysfs on /sys type sysfs (rw,nosuid,nodev,noexec,relatime)
proc on /proc type proc (rw,nosuid,nodev,noexec,relatime)
/dev/nvme0n1p2 on / type ext4 (rw,relatime,errors=remount-ro)
tmpfs on /dev/shm type tmpfs (rw,nosuid,nodev)
tmpfs on /tmp type tmpfs (rw,nosuid,nodev)`);

def('lsmod','list kernel modules','lsmod',
  'Shows loaded kernel modules.',
  () => `Module                  Size  Used by
nf_tables             217088  0
ext4                  745472  1
virtio_net             57344  0
usbhid                 32768  0`);

def('dmesg','kernel messages','dmesg [-T] [-l level]',
  'Shows kernel ring buffer messages. Requires root.',
  a => {
    if (!S.root) throw 'dmesg: read kernel buffer failed: Operation not permitted';
    return `[    0.000000] Linux version 6.8.0-52-generic
[    0.000000] BIOS-provided physical RAM map
[    1.234567] eth0: renamed from veth1234abc
[  273.012345] NET: Registered PF_INET6 protocol family`;
  });

def('systemctl','systemd manager','systemctl [status|start|stop|enable|disable] <unit>',
  'Manages systemd services (system not booted with systemd).',
  () => 'System has not been booted with systemd as init system (PID 1).\nFailed to connect to bus: Host is down\n');

def('crontab','manage user crontabs','crontab [-l] [-e] [-r]',
  'Lists/edits user crontab.\n  -l list  -e edit  -r remove',
  a => a[0]==='-l' ? `no crontab for ${S.user}` : 'Usage: crontab [-u user] [-l | -r | -e] [-i] [file]');

def('ufw','uncomplicated firewall','ufw [status|enable|disable|allow|deny]',
  'Controls the UFW firewall.',
  a => {
    if (!S.root) throw 'ufw: Need to be root to run ufw commands.';
    return a[0]==='status'
      ? 'Status: active\n\nTo           Action  From\n--           ------  ----\n22/tcp       ALLOW   Anywhere\n80/tcp       ALLOW   Anywhere\n443/tcp      ALLOW   Anywhere'
      : '';
  });

def('iptables','netfilter administration','iptables [-L] [-F] [-A chain] [-D chain N]',
  'Manages netfilter rules. Requires root.',
  a => {
    if (!S.root) throw 'iptables v1.8.7 (nf_tables): Could not fetch rule set generation id: Permission denied (you must be root)';
    return 'Chain INPUT (policy ACCEPT)\ntarget     prot opt source               destination\nACCEPT     tcp  --  anywhere             anywhere             tcp dpt:ssh\nChain FORWARD (policy DROP)\nChain OUTPUT (policy ACCEPT)';
  });

def('strace','trace system calls','strace [-p PID] [-e EXPR] [command...]',
  'Traces system calls and signals.',
  a => a.includes('-p')
    ? `strace: attach: ptrace(PTRACE_SEIZE, ${a[a.indexOf('-p')+1]||1}): Operation not permitted`
    : `execve("/usr/bin/${a[0]||'ls'}", ...) = 0\nbrk(NULL) = 0x55a3f8a4c000\nopen("/etc/ld.so.cache", O_RDONLY) = 3\n...`);

def('ldd','shared library dependencies','ldd <file>',
  'Shows shared library dependencies.',
  a => a[0]
    ? `\tlinux-vdso.so.1 (0x00007ffc5a3f8000)\n\tlibc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f8a3b200000)\n\t/lib64/ld-linux-x86-64.so.2 (0x00007f8a3b600000)`
    : 'ldd: missing file argument');

def('objdump','display object info','objdump [-d] [-f] [-x] <file>',
  'Displays object file information.',
  a => !a[0] ? 'objdump: no input files' : `${a[0]}:     file format elf64-x86-64\narchitecture: i386:x86-64\n\nDisassembly of section .text:\n...`);

def('strings','find printable strings','strings [-n N] [file...]',
  'Extracts printable character sequences.',
  (a, ctx) => (srcText(a.filter(x=>!x.startsWith('-')), ctx).match(/[\x20-\x7e]{4,}/g)||[]).join('\n'));

/* ── network ───────────────────────────────────────────────────────────────── */
def('ip','network configuration','ip [addr|link|route|neigh|rule] [show|add|del]',
  `IP network configuration tool.\n  ip addr show          — IP addresses\n  ip addr show eth0     — specific interface\n  ip link show          — interfaces\n  ip route show         — routing table\n  ip neigh              — ARP/NDP table\n  ip -br a              — brief format\n  ip route get 8.8.8.8  — route lookup`,
  a => {
    // skip flags like -br -4 -6 --color to find the subcommand
    const subcmds = a.filter(x => !x.startsWith('-'));
    const o = subcmds[0]||'addr';
    if (o==='addr'||o==='a'||o==='address'||!a.length) return `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 08:00:27:8c:13:59 brd ff:ff:ff:ff:ff:ff
    inet ${IP}/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86311sec preferred_lft 86311sec`;
    if (o==='route'||o==='r') return `default via 192.168.1.1 dev eth0 proto dhcp src ${IP} metric 100\n192.168.1.0/24 dev eth0 proto kernel scope link src ${IP}`;
    if (o==='link'||o==='l') return `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536\n2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP`;
    if (o==='neigh'||o==='n') return `192.168.1.1 dev eth0 lladdr c0:ff:ee:ab:cd:ef REACHABLE\n192.168.1.100 dev eth0 lladdr de:ad:be:ef:00:01 STALE`;
    return '';
  });

def('ifconfig','legacy network interface config','ifconfig [iface] [up|down]',
  'Legacy network interface configuration.',
  () => `eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500
      inet ${IP}  netmask 255.255.255.0  broadcast 192.168.1.255
      ether 08:00:27:8c:13:59  txqueuelen 1000  (Ethernet)
      RX packets 25432  bytes 3482156 (3.3 MiB)
      TX packets 18234  bytes 2341234 (2.2 MiB)

lo:   flags=73<UP,LOOPBACK,RUNNING>  mtu 65536
      inet 127.0.0.1  netmask 255.0.0.0
      loop  txqueuelen 1000  (Local Loopback)`);

def('ping','send ICMP echo requests','ping [-c N] [-i N] [-s N] <host>',
  `Sends ICMP echo requests.\n  -c N  count  -i N  interval (sec)  -s N  packet size\nExample: ping -c 4 8.8.8.8`,
  async a => {
    const host = a.find(x=>!x.startsWith('-'))||'127.0.0.1';
    const count = a.includes('-c') ? +a[a.indexOf('-c')+1] : 4;
    print(`PING ${host} (${host}): 56 data bytes`);
    for (let i = 1; i <= Math.min(count, 4); i++) {
      await sleep(300);
      print(`64 bytes from ${host}: icmp_seq=${i} ttl=64 time=${(Math.random()*20+1).toFixed(3)} ms`);
    }
    return `\n--- ${host} ping statistics ---\n${count} packets transmitted, ${count} received, 0% packet loss`;
  });

def('ss','socket statistics','ss [-t] [-u] [-l] [-p] [-n] [-a] [-s]',
  `-t TCP  -u UDP  -l listening  -p processes  -n numeric  -a all  -s summary`,
  a => {
    const flags = a.join('').replace(/-/g,'');
    if (flags.includes('s') && !a.find(x=>!x.startsWith('-'))) return `Total: 177\nTCP:   5 (estab 1, closed 0, orphaned 0, timewait 0)\n\nTransport Total     IP        IPv6\nTCP\t  5         3         2\nUDP\t  3         2         1\n`;
    const hdr = `Netid  State      Recv-Q Send-Q Local Address:Port    Peer Address:Port\n`;
    const rows = [
      ['tcp','LISTEN','0','4096','127.0.0.1:3306','0.0.0.0:*'],
      ['tcp','LISTEN','0','128','0.0.0.0:22','0.0.0.0:*'],
      ['tcp','LISTEN','0','511','0.0.0.0:80','0.0.0.0:*'],
      ['tcp','ESTAB','0','0',`${IP}:22`,'192.168.1.1:51234'],
    ];
    const show = flags.includes('l') || flags.includes('a') ? rows : rows.filter(r=>r[1]==='ESTAB');
    return hdr + show.map(r => r.map((x,i) => i<4?x.padEnd(6):x.padEnd(20)).join(' ')).join('\n');
  });

def('netstat','network statistics','netstat [-t] [-u] [-l] [-n] [-p] [-a]',
  'Shows network connections, routing table, interface statistics.',
  () => `Active Internet connections (w/o servers)
Proto Recv-Q Send-Q Local Address           Foreign Address         State
tcp        0      0 ${IP}:22               192.168.1.1:51234       ESTABLISHED
tcp        0      0 127.0.0.1:3306          0.0.0.0:*               LISTEN
tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN
tcp        0      0 0.0.0.0:80              0.0.0.0:*               LISTEN`);

def('nmap','network mapper','nmap [-sV] [-sS] [-sC] [-p PORT] [-A] [-O] <host>',
  `Network discovery and security scanning.\n  -sV version  -sS SYN  -sC scripts  -p PORT  -A aggressive  -O OS\nExample:\n  nmap -sV 192.168.1.1\n  nmap -p 22,80,443 10.10.10.10\n  nmap -sC -sV -oN scan.txt 10.10.10.10`,
  async a => {
    const host = a.find(x=>!x.startsWith('-'))||'127.0.0.1';
    await sleep(800);
    return `Starting Nmap 7.94 ( https://nmap.org )
Nmap scan report for ${host}
Host is up (0.0012s latency).
Not shown: 997 closed tcp ports (reset)
PORT     STATE SERVICE  VERSION
22/tcp   open  ssh      OpenSSH 8.4p1 Debian 5+deb11u3
80/tcp   open  http     Apache httpd 2.4.56 ((Debian))
|_http-server-header: Apache/2.4.56 (Debian)
3306/tcp open  mysql    MariaDB (unauthorized)

Service detection performed. Please report any incorrect results at https://nmap.org/submit/
Nmap done: 1 IP address (1 host up) scanned in 2.47 seconds`;
  });

def('curl','transfer data with URLs','curl [-s] [-o FILE] [-L] [-I] [-X METHOD] [-d DATA] [-H HDR] <url>',
  `HTTP/FTP client.\n  -s silent  -o FILE  -L follow redirects  -I headers only\n  -X METHOD  -d DATA  -H HEADER\nExample: curl -s https://example.com\n  curl -I https://httpbin.org/get`,
  async a => {
    const url = a.find(x=>!x.startsWith('-'))||'';
    if (!url) throw 'curl: no URL specified';
    if (a.includes('-I')) return `HTTP/1.1 200 OK\nDate: ${new Date().toUTCString()}\nContent-Type: text/html\nServer: Apache/2.4.56 (Debian)\nContent-Length: 1337`;
    return `curl: (6) Could not resolve host: ${url.replace(/https?:\/\//,'').split('/')[0]}\n(Network access is simulated — this is a portfolio terminal)`;
  });

def('wget','download files','wget [-q] [-O FILE] [-r] <url>',
  'Non-interactive network downloader (simulated).',
  a => { const url = a.find(x=>!x.startsWith('-'))||''; return `wget: (1) ${url}: Name or service not known\n(Network access is simulated)`; });

def('ssh','OpenSSH client','ssh [-p PORT] [-i KEY] [-L port:host:port] [user@]host [command]',
  `Remote login tool.\n  -p PORT  -i KEY  -L local port forwarding\nExample: ssh kerem@192.168.1.100\n  ssh -L 8080:127.0.0.1:80 user@server`,
  a => { const host = a.find(x=>!x.startsWith('-'))||''; return `ssh: connect to host ${host} port 22: Connection refused`; });

def('scp','secure remote copy','scp [-P PORT] [-r] <src> <dst>',
  'Copies files over SSH (simulated).',
  () => 'scp: (1) Could not resolve hostname: Connection refused');

/* ── lsb / arch ───────────────────────────────────────────────────────────── */
def('lsb_release','LSB info','lsb_release [-a] [-d] [-r] [-c] [-i]',
  'Shows Linux Standard Base information.',
  a => a.includes('-d') ? 'Description:\tDebian GNU/Linux 11 (bullseye)' :
    `No LSB modules are available.\nDistributor ID:\tDebian\nDescription:\tDebian GNU/Linux 11 (bullseye)\nRelease:\t11\nCodename:\tbullseye`);

def('arch','machine architecture','arch','Prints machine architecture.',() => 'x86_64');
def('nproc','processor count','nproc [--all]','Prints number of processing units.',() => '16');
def('tty','terminal name','tty','Prints terminal file name.',() => '/dev/pts/0');

def('locale','locale settings','locale [-a] [-m]',
  'Shows locale settings.',
  () => `LANG=en_US.UTF-8\nLANGUAGE=\nLC_CTYPE="en_US.UTF-8"\nLC_MESSAGES="en_US.UTF-8"\nLC_ALL=`);

def('ulimit','user resource limits','ulimit [-a] [-n N] [-s N]',
  'Shows or sets user resource limits.',
  a => a[0]==='-a'
    ? `core file size          (blocks, -c) 0\ndata seg size           (kbytes, -d) unlimited\nopen files                      (-n) 1024\nmax user processes              (-u) 7794\nvirtual memory          (kbytes, -v) unlimited`
    : 'unlimited');

def('umask','file creation mask','umask [mask]',
  'Shows or sets the file mode creation mask.',
  a => a[0] ? '' : '0022');

/* ── neofetch / contact / repos / theme ───────────────────────────────────── */
def('neofetch','system summary','neofetch',
  'Displays system info with fancy ASCII art.',
  () => `${S.user}@${HOSTNAME}
-------------------
OS:        Debian GNU/Linux 11 x86_64
Kernel:    6.8.0-52-generic
Shell:     bash 5.2 (simulated)
Terminal:  portfolio-term
CPU:       Intel i7-13700K @ 5.4GHz
Memory:    32768MiB / 32768MiB
Focus:     cryptography · malware research · PQC
Uni:       AGH University of Krakow
Fav vuln:  Pixie-Dust (WPS)
Fav food:  spinach pancakes
THM rank:  Top 4% worldwide
Uptime:    3 days, 7:12`);

def('repos','show GitHub repos','repos',
  'Fetches and displays GitHub repository list.',
  async () => {
    const r = await getRepos();
    return r.length
      ? r.map(x => `★ ${String(x.stars).padEnd(4)} ${x.name}\n       ${x.desc}`).join('\n')
      : 'Could not load repositories.';
  });

def('contact','show contact info','contact',
  'Displays contact details.',
  () => `mail:   kerem.ozdogan@onet.pl\ngithub: github.com/Turekkerem\nthm:    tryhackme.com/p/turekkerem`);

const THEMES = {
  blue:'#3b82f6', green:'#10b981', purple:'#8b5cf6',
  red:'#ef4444', amber:'#f59e0b', cyan:'#06b6d4',
  pink:'#ec4899', white:'#f3f4f6', yellow:'#eab308',
};

def('readlink','print resolved symlink','readlink [-f] <file>',
  'Prints resolved symlink target. -f canonicalize.',
  a => {
    const p = resolvePath(a.find(x=>!x.startsWith('-'))||'');
    if (!p || !exists(p)) throw `readlink: ${a[0]||''}: No such file or directory`;
    return p;
  });

def('realpath','print resolved path','realpath <path>',
  'Prints the resolved absolute path.',
  a => {
    if (!a[0]) throw 'realpath: missing operand';
    return resolvePath(a[0]);
  });

def('basename','strip directory and suffix','basename <path> [suffix]',
  'Strips directory prefix. Optionally strips suffix.',
  a => {
    if (!a[0]) throw 'basename: missing operand';
    const b = a[0].replace(/\/+$/, '').split('/').pop() || '/';
    return a[1] && b.endsWith(a[1]) ? b.slice(0,-a[1].length) : b;
  });

def('dirname','strip last path component','dirname <path>',
  'Strips the last component from a path.',
  a => {
    if (!a[0]) throw 'dirname: missing operand';
    const d = a[0].replace(/\/+$/, '').split('/').slice(0,-1).join('/');
    return d || '/';
  });

def('seq','print sequence of numbers','seq [FIRST] [INCR] LAST',
  'Prints sequence of numbers.\n  seq 5  → 1 to 5\n  seq 2 10  → 2 to 10\n  seq 1 2 10  → 1 3 5 7 9',
  a => {
    const nums = a.filter(x=>!x.startsWith('-')).map(Number);
    let first=1, step=1, last;
    if (nums.length===1) last=nums[0];
    else if (nums.length===2) { [first,last]=nums; }
    else { [first,step,last]=nums; }
    if (!last) throw 'seq: missing operand';
    const out=[];
    for (let i=first; step>0?i<=last:i>=last; i+=step) out.push(i);
    return out.join('\n');
  });

def('yes','print string repeatedly','yes [string]',
  'Outputs string (default "y") repeatedly. Ctrl+C to stop.',
  a => Array(10).fill(a[0]||'y').join('\n'));

def('bc','calculator','bc',
  'Simple arithmetic (stdin or args).\n  bc <<< "2^10"\n  echo "5*7" | bc',
  (a,ctx) => {
    const expr = (ctx.stdin||a.join(' ')||'0').trim();
    try {
      // safe eval of arithmetic only
      const safe = expr.replace(/[^0-9+\-*/%.() \n^]/g,'');
      if (!safe.trim()) return '';
      // ^ to ** for JS
      const result = Function('"use strict";return (' + safe.replace(/\^/g,'**') + ')')();
      return String(result);
    } catch { throw `bc: syntax error in '${expr.slice(0,30)}'`; }
  });

def('cal','display calendar','cal [[month] year]',
  'Shows a simple calendar.',
  a => {
    const now = new Date();
    const m = a.length>=2?+a[0]-1:now.getMonth();
    const y = a.length>=2?+a[1]:a.length===1?+a[0]:now.getFullYear();
    const d = new Date(y,m,1);
    const months=['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
    const days=['Su','Mo','Tu','We','Th','Fr','Sa'];
    const hdr=`${months[d.getMonth()]} ${y}`;
    const pad=Math.floor((20-hdr.length)/2);
    let out=' '.repeat(pad)+hdr+'\n'+days.join(' ')+'\n';
    let col=d.getDay();
    out+='   '.repeat(col);
    const daysInMonth=new Date(y,m+1,0).getDate();
    for (let i=1;i<=daysInMonth;i++){
      out+=String(i).padStart(2);
      col++;
      if(col===7){out+='\n';col=0;}else out+=' ';
    }
    return out;
  });

def('xdg-open','open file or URL','xdg-open <file|url>',
  'Opens a file or URL with the default application.',
  a => { if(!a[0]) throw 'xdg-open: missing argument'; return `Opening ${a[0]}...`; });

def('python3','Python interpreter','python3 [-c CMD] [file]',
  'Simulated Python 3 interpreter.\n  python3 -c "print(2**10)"\n  python3 script.py',
  async (a,ctx) => {
    if (a[0]==='-c' && a[1]) {
      const code=a[1];
      const pm=code.match(/^print\((.+)\)$/);
      if(pm){
        try{const v=Function('"use strict";return '+pm[1].replace(/\^/g,'**'))();return String(v);}
        catch{}
      }
      if(code.includes('import')) return `Traceback (most recent call last):\n  File "<string>", line 1\nModuleNotFoundError: No module named '${code.match(/import (\w+)/)?.[1]||'?'}'`;
      return `Python 3.11.2 (simulated)\n>>> ${code}`;
    }
    if(a[0]&&!a[0].startsWith('-')){
      const p=resolvePath(a[0]);
      if(!(p in FS)) throw `python3: can't open file '${a[0]}': No such file or directory`;
      return `Python 3.11.2 (simulated)\nRunning ${a[0]}...\n[Execution simulated]`;
    }
    return 'Python 3.11.2 (default, Nov 11 2026)\n[GCC 12.2.0] on linux\nType "help" for more information.\n>>>';
  });

def('pip3','Python package manager','pip3 install <pkg>',
  'Python package manager (simulated).',
  a => a[0]==='install'&&a[1]
    ? `Collecting ${a[1]}\n  Downloading ${a[1]}-1.0.0-py3-none-any.whl\nInstalling collected packages: ${a[1]}\nSuccessfully installed ${a[1]}-1.0.0`
    : 'pip 23.0.1 from /usr/lib/python3/dist-packages/pip (python 3.11)');

def('git','version control','git [clone|init|status|log|diff|add|commit|push|pull] [args]',
  'Git version control system.\n  git status\n  git log --oneline\n  git clone <url>',
  a => {
    const sub=a[0]||'';
    if(!sub) return 'usage: git [--version] [--help] [-C <path>] <command> [<args>]\n\nCommon Git commands:\n  clone    Clone a repository\n  init     Create an empty repository\n  status   Show the working tree status\n  log      Show commit logs\n  add      Add file contents to the index\n  commit   Record changes to the repository\n  push     Update remote refs\n  pull     Fetch from and integrate with another repository';
    if(sub==='--version') return 'git version 2.39.2';
    if(sub==='status') return `On branch main\nYour branch is up to date with 'origin/main'.\n\nnothing to commit, working tree clean`;
    if(sub==='log') return `commit ${rhex(20)} (HEAD -> main, origin/main)\nAuthor: Kerem Ozdogan <kerem.ozdogan@onet.pl>\nDate:   Mon Nov 11 00:00:00 2026 +0000\n\n    Initial commit`;
    if(sub==='clone') return a[1]?`Cloning into '${a[1].split('/').pop().replace('.git','')}'...\nremote: Enumerating objects: 42, done.\ndone.`:'usage: git clone <repository>';
    if(sub==='diff') return '';
    if(sub==='add'||sub==='commit'||sub==='push'||sub==='pull') return `git: ${sub} simulated.`;
    return `git: '${sub}' is not a git command. See 'git --help'.`;
  });

def('vim','text editor','vim [file]',
  'Vi/Vim text editor (simulated — opens file read-only).',
  (a,ctx) => {
    if(!a[0]) return `
  VIM - Vi IMproved 9.0  (2022 Jun 28)

  type :q to quit, :help for help
`;
    try { const c=readFile(a[0]); return `"${a[0]}" ${lns(c).length}L, ${c.length}C
${c}
~
"${a[0]}" [readonly]`; }
    catch(e) { return `"${a[0]}" [New File]`; }
  });

def('nano','text editor','nano [file]',
  'Simple text editor (simulated).',
  (a,ctx) => {
    if(!a[0]) return 'GNU nano 7.2  New Buffer';
    try { return `GNU nano 7.2  ${a[0]}

${readFile(a[0])}

^G Help  ^X Exit  ^S Save  ^W Where Is`; }
    catch { return `GNU nano 7.2  ${a[0]}  [New File]`; }
  });

def('less','view file with pager','less [file]',
  'Views file content (simulated, same as cat).',
  (a,ctx) => a.length ? srcText(a.filter(x=>!x.startsWith('-')), ctx) : (ctx.stdin||''));

def('head','output first N lines','head [-n N] [file...]',
  'Prints first N lines (default 10).\n  head -n 5 /etc/passwd\n  cat file | head -20',
  (a, ctx) => {
    let n=10, rest=[...a];
    for(let i=0;i<rest.length;i++){
      if(rest[i]==='-n'&&rest[i+1]){n=+rest.splice(i,2)[1];break;}
      if(/^-\d+$/.test(rest[i])){n=-+rest.splice(i,1)[0];break;}
    }
    const inp = rest.filter(x=>!x.startsWith('-')).length
      ? srcText(rest.filter(x=>!x.startsWith('-')), ctx)
      : (ctx.stdin??'');
    return lns(inp).slice(0,n).join('\n');
  });

def('tail','output last N lines','tail [-n N] [-f] [file...]',
  'Prints last N lines (default 10).\n  tail -n 5 /etc/passwd\n  tail -f /var/log/syslog',
  (a, ctx) => {
    let n=10, rest=[...a].filter(x=>x!=='-f'&&x!=='--follow');
    for(let i=0;i<rest.length;i++){
      if(rest[i]==='-n'&&rest[i+1]){n=+rest.splice(i,2)[1];break;}
      if(/^-\d+$/.test(rest[i])){n=-+rest.splice(i,1)[0];break;}
    }
    const inp = rest.filter(x=>!x.startsWith('-')).length
      ? srcText(rest.filter(x=>!x.startsWith('-')), ctx)
      : (ctx.stdin??'');
    return lns(inp).slice(-Math.abs(n)).join('\n');
  });
def('theme','change accent color',`theme <${Object.keys(THEMES).join('|')}>`,
  `Changes the page accent colour.\nColors: ${Object.keys(THEMES).join(', ')}`,
  a => {
    const c = THEMES[a[0]?.toLowerCase()];
    if (!c) throw `Usage: theme ${Object.keys(THEMES).join('|')}`;
    document.documentElement.style.setProperty('--accent', c);
    document.documentElement.style.setProperty('--ok', c);
    return `Theme set to ${a[0]}.`;
  });

/* ── fun ───────────────────────────────────────────────────────────────────── */
def('sl','steam locomotive','sl',
  'A penalty for mistyping ls.',
  async () => { await triggerSL(); return ''; });

def('snake','play snake','snake',
  'Arrow keys to move. Eat * to grow. Q to quit.',
  () => { startSnake(); return ''; });

def('linpeas','run LinPEAS','./linpeas.sh\nbash linpeas.sh\nchmod +x linpeas.sh && ./linpeas.sh',
  'Privilege escalation script. Requires chmod +x first.',
  async (a, ctx) => {
    const p = resolvePath('./linpeas.sh');
    if (!EXE.has(p)) throw './linpeas.sh: Permission denied (hint: chmod +x linpeas.sh)';
    await triggerLinpeas(); return '';
  });

/* ── offensive ───────────────────────────────────────────────────────────── */
def('msfconsole','Metasploit Framework','msfconsole',
  'Interactive Metasploit console.\nCommands: search  use  options  set  run/exploit  back  sessions  exit',
  async () => { await startMsf(); return ''; });

def('airodump-ng','capture 802.11 frames','airodump-ng [--bssid MAC] [-c CH] [-w FILE] <interface>',
  `Monitor-mode 802.11 frame capture.\n  --bssid MAC  target AP  -c CH  channel  -w FILE  write to file\nExample: airodump-ng wlan0mon\n  airodump-ng -c 6 --bssid AA:BB:CC:DD:EE:01 -w capture wlan0mon`,
  async () => { await triggerAirodump(); return ''; });

def('aireplay-ng','inject 802.11 frames','aireplay-ng [--deauth N] [-a BSSID] [-c STA] <interface>',
  `Frame injection tool.\n  --deauth N   send N deauth frames  -a BSSID  target AP\n  -c STA       target station  --fakeauth  fake authentication\nExample: aireplay-ng --deauth 64 -a AA:BB:CC:DD:EE:01 wlan0mon`,
  async () => { await triggerAireplay(); return ''; });

def('aircrack-ng','WEP/WPA key cracker','aircrack-ng [-w WORDLIST] [-b BSSID] <capture.cap>',
  `Dictionary attack on 802.11 handshakes.\n  -w WORDLIST  dictionary file  -b BSSID  target AP\nExample:\n  aircrack-ng -w /usr/share/wordlists/rockyou.txt wpa_handshake.cap\n  aircrack-ng -b AA:BB:CC:DD:EE:01 -w wordlist.txt capture-01.cap`,
  async () => { await triggerAircrack(); return ''; });

def('ssh-keygen','generate SSH key pairs','ssh-keygen [-t rsa|ed25519] [-b BITS] [-C comment] [-f file] [-l]',
  `-t key type  -b bits (RSA only)  -C comment  -f output file  -l show fingerprint\nSupported: rsa (2048/4096), ed25519\nKeys are auto-downloaded as files.\nExample:\n  ssh-keygen -t ed25519\n  ssh-keygen -t rsa -b 4096 -C "kerem@portfolio"\n  ssh-keygen -t ed25519 -f ~/.ssh/github_ed25519`,
  async a => {
    if (a.includes('-l')) {
      const pub = FS[`${HOME}/.ssh/id_rsa.pub`]||'';
      return `2048 SHA256:${btoa(pub).slice(0,43)} kerem@portfolio (RSA)`;
    }
    const tI = a.indexOf('-t'); const keyType = (tI>=0 ? a[tI+1] : 'rsa').toLowerCase();
    const bI = a.indexOf('-b'); const bits = bI>=0 ? +a[bI+1] : 4096;
    const fI = a.indexOf('-f'); const fname = fI>=0 ? a[fI+1] : (keyType==='ed25519'?'id_ed25519':'id_rsa');
    const cI = a.indexOf('-C'); const comment = cI>=0 ? a[cI+1] : 'kerem@portfolio';
    return triggerSshKeygen(keyType, bits, fname, comment);
  });

def('gpg','GNU Privacy Guard','gpg --gen-key [-t TYPE]\ngpg --list-keys\ngpg --fingerprint\ngpg -e -r RECIP FILE\ngpg -d FILE',
  `PGP and post-quantum key operations.\nAlgorithms:\n  rsa, ed25519, brainpool   — classical\n  kyber-768, kyber-1024     — post-quantum (FIPS 203 ML-KEM)\n  hybrid                    — Ed25519 + ML-KEM-768\nOptions: -b BITS  --name "X"  --email "Y"\nExample:\n  gpg --gen-key -t ed25519\n  gpg --gen-key -t kyber-768\n  gpg --gen-key -t hybrid\n  gpg --list-keys`,
  async a => {
    if (a[0]==='--list-keys'||a[0]==='--list-secret-keys')
      return `/home/kerem/.gnupg/pubring.kbx\n------------------------------\npub   rsa4096 2026-01-01 [SC]\n      DEADBEEFCAFEBABE1234567890ABCDEF01234567\nuid           [ultimate] Kerem Ozdogan <kerem.ozdogan@onet.pl>\nsub   rsa4096 2026-01-01 [E]`;
    if (a[0]==='--fingerprint')
      return `pub   rsa4096 2026-01-01 [SC]\n      DEAD BEEF CAFE BABE 1234  5678 90AB CDEF 0123 4567\nuid           [ultimate] Kerem Ozdogan <kerem.ozdogan@onet.pl>`;
    if (!a.includes('--gen-key')&&!a.includes('--full-generate-key'))
      return `gpg (GnuPG) 2.2.27\nUsage: gpg --gen-key -t [rsa|ed25519|brainpool|kyber-768|kyber-1024|hybrid]`;
    const tI = a.indexOf('-t'); const algo = (tI>=0 ? a[tI+1] : 'rsa').toLowerCase();
    const nI = a.indexOf('--name'); const uname = nI>=0 ? a[nI+1] : 'Kerem Ozdogan';
    const eI = a.indexOf('--email'); const email = eI>=0 ? a[eI+1] : 'kerem.ozdogan@onet.pl';
    const bI = a.indexOf('-b'); const bits = bI>=0 ? +a[bI+1] : 4096;
    return triggerGpgGen(algo, uname, email, bits);
  });

def('openssl','OpenSSL toolkit','openssl [req|genrsa|rsa|x509|s_client|s_server|enc|dgst|rand]',
  `Cryptographic toolkit.\n  openssl genrsa -out key.pem 4096\n  openssl req -new -key key.pem -out csr.pem\n  openssl x509 -in cert.pem -text\n  openssl s_client -connect example.com:443\n  openssl rand -hex 32`,
  async a => {
    const sub = a[0]||'';
    if (sub==='rand') {
      const n = a.includes('-hex')?+(a[a.indexOf('-hex')+1]||16)*2:+(a[1]||16);
      return rhex(n);
    }
    if (sub==='genrsa') {
      await sleep(300);
      return `Generating RSA private key, ${a.at(-1)||4096} bit long modulus\n...+++\n...+++\ne is 65537 (0x010001)`;
    }
    if (sub==='dgst') {
      const algo = (a.find(x=>x.startsWith('-'))||'-sha256').slice(1);
      return `${algo}(stdin)= ${rhex(32)}`;
    }
    if (sub==='s_client') return `CONNECTED(00000003)\ndepth=2 C=IE, O=ZeroSSL, CN=ZeroSSL ECC Domain Secure Site CA\n...`;
    return `OpenSSL 3.0.11 19 Sep 2023 (Library: OpenSSL 3.0.11 19 Sep 2023)`;
  });

def('mysql','MariaDB client','mysql [-u USER] [-p[PASS]] [-h HOST] [-D DB] [-e "QUERY"]',
  `Connect to MariaDB/MySQL.\n  -u user  -p prompt password (or -pPASS)  -h host  -D database\n  -e "QUERY"  execute and exit\nExample:\n  mysql -u root -pTooMuchMassToPassThroughSecurity\n  mysql -u root -pTooMuchMassToPassThroughSecurity ctf_db\n  mysql -u root -e "SHOW DATABASES;"\n  mysql -u webapp -pW3bApp#2019 ctf_db`,
  async a => {
    const uI = a.indexOf('-u');
    const user_ = uI>=0 ? a[uI+1] : (a.find(x=>x.startsWith('-u'))||'-u').slice(2) || S.user;
    const pArg = a.find(x=>x==='-p'||x.startsWith('-p')&&x.length>2);
    const pw_ = pArg&&pArg.length>2 ? pArg.slice(2) : '';
    const pFlag = !!pArg;
    const eI = a.indexOf('-e'); const exec_ = eI>=0 ? a[eI+1] : null;
    const dbPos = a.find(x=>!x.startsWith('-')&&x!==user_&&x!==pw_);
    const db_ = dbPos || '';
    return triggerMysql(user_, pw_, db_, exec_, pFlag && !pw_);
  });

/* ══════════════════════════════════════════════════════════════════════════
   ASYNC FEATURE FUNCTIONS
   ══════════════════════════════════════════════════════════════════════════ */

/* ssh-keygen */
async function triggerSshKeygen(keyType, bits, fname, comment) {
  print(`Generating public/private ${keyType} key pair.`);
  print(`Enter file in which to save the key (~/.ssh/${fname}):`);
  await sleep(200);

  const b64 = bytes => { let s=''; bytes.forEach(b => s+=String.fromCharCode(b)); return btoa(s); };
  const fmt = (data, ll=64) => { const ls=[]; for(let i=0;i<data.length;i+=ll) ls.push(data.slice(i,i+ll)); return ls.join('\n'); };
  const uint32BE = n => { const b=new ArrayBuffer(4); new DataView(b).setUint32(0,n,false); return new Uint8Array(b); };
  const strBytes = s => new TextEncoder().encode(s);
  const concat = (...arrs) => { const t=arrs.reduce((s,a)=>s+a.length,0),r=new Uint8Array(t); let o=0; arrs.forEach(a=>{r.set(a,o);o+=a.length;}); return r; };

  let privPem = '', pubContent = '';

  if (keyType === 'ed25519') {
    let pub = crypto.getRandomValues(new Uint8Array(32));
    let priv = crypto.getRandomValues(new Uint8Array(64));
    try { if (typeof nacl !== 'undefined') { const kp=nacl.sign.keyPair(); pub=kp.publicKey; priv=kp.secretKey; } } catch {}
    const sshStr = strBytes('ssh-ed25519');
    const pubBlob = concat(uint32BE(sshStr.length),sshStr,uint32BE(pub.length),pub);
    const chk = crypto.getRandomValues(new Uint8Array(4));
    const privBlob = concat(chk,chk,uint32BE(sshStr.length),sshStr,uint32BE(pub.length),pub,uint32BE(priv.length),priv,uint32BE(comment.length),strBytes(comment));
    const pad = new Uint8Array(8-(privBlob.length%8)).map((_,i)=>i+1);
    const padded = concat(privBlob,pad);
    const magic = strBytes('openssh-key-v1\0');
    const none_ = strBytes('none');
    const body = concat(magic,uint32BE(none_.length),none_,uint32BE(none_.length),none_,uint32BE(0),uint32BE(1),uint32BE(pubBlob.length),pubBlob,uint32BE(padded.length),padded);
    privPem = `-----BEGIN OPENSSH PRIVATE KEY-----\n${fmt(b64(body))}\n-----END OPENSSH PRIVATE KEY-----\n`;
    pubContent = `ssh-ed25519 ${b64(pubBlob)} ${comment}`;
  } else {
    bits = bits || 4096;
    try {
      if (typeof forge !== 'undefined') {
        print(`Generating RSA ${bits}-bit key (this may take a moment)...`);
        await sleep(50);
        const kp = await new Promise(res => forge.pki.rsa.generateKeyPair({bits,workers:0},(_,kp)=>res(kp)));
        privPem = forge.pki.privateKeyToPem(kp.privateKey);
        pubContent = forge.ssh.publicKeyToOpenSSH(kp.publicKey) + ` ${comment}`;
      } else throw new Error('forge unavailable');
    } catch {
      const fake = crypto.getRandomValues(new Uint8Array(bits/8));
      privPem = `-----BEGIN RSA PRIVATE KEY-----\n${fmt(b64(fake))}\n-----END RSA PRIVATE KEY-----\n`;
      pubContent = `ssh-rsa ${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(256))))} ${comment}`;
    }
  }

  FS[`${HOME}/.ssh/${fname}`] = privPem;
  FS[`${HOME}/.ssh/${fname}.pub`] = pubContent + '\n';
  downloadFile(fname, privPem);
  downloadFile(fname+'.pub', pubContent+'\n');

  const fp = btoa(pubContent).slice(0,43).replace(/\+/g,'/');
  const art = `+--[${keyType.toUpperCase()} ${bits||256}]--+\n` +
    Array.from({length:9},() => `|${Array.from({length:17},()=>' .o+=*BOX@%&#/^'[rnd(0,15)]).join('')}|`).join('\n') +
    `\n+----[SHA256]-----+`;
  return `\nYour identification has been saved in ~/.ssh/${fname}\nYour public key has been saved in ~/.ssh/${fname}.pub\nThe key fingerprint is:\nSHA256:${fp} ${comment}\nThe key's randomart image is:\n${art}`;
}

/* gpg */
async function triggerGpgGen(algo, uname, email, bits) {
  print(`gpg: generating ${algo} key pair for "${uname} <${email}>"...`);
  await sleep(400);
  const b64 = bytes => { let s=''; bytes.forEach(b=>s+=String.fromCharCode(b)); return btoa(s); };
  const fmt = (d,ll=64) => { const ls=[]; for(let i=0;i<d.length;i+=ll) ls.push(d.slice(i,i+ll)); return ls.join('\n'); };
  let privPem = '', pubPem = '';
  const pqc = ['kyber-768','kyber-1024','hybrid'].includes(algo);
  if (pqc) {
    const sizes = {'kyber-768':[1184,2400],'kyber-1024':[1568,3168],'hybrid':[1184+32,2400+64]};
    const [ps,ss] = sizes[algo]||sizes['kyber-768'];
    const pubBytes = crypto.getRandomValues(new Uint8Array(ps));
    const secBytes = crypto.getRandomValues(new Uint8Array(ss));
    const header = algo==='hybrid' ? 'COMPOSITE ED25519-MLKEM768' : algo==='kyber-1024' ? 'ML-KEM-1024' : 'ML-KEM-768';
    privPem = `-----BEGIN ${header} PRIVATE KEY-----\n${fmt(b64(secBytes))}\n-----END ${header} PRIVATE KEY-----\n`;
    pubPem  = `-----BEGIN ${header} PUBLIC KEY-----\n${fmt(b64(pubBytes))}\n-----END ${header} PUBLIC KEY-----\n`;
    print(`[*] ${algo==='hybrid'?'Generating hybrid Ed25519+ML-KEM-768...':'Generating '+header+' key matrices...'}`);
    await sleep(300);
  } else {
    try {
      if (typeof openpgp !== 'undefined') {
        const opts = { userIDs:[{name:uname,email}], format:'armored' };
        if (algo==='rsa') { opts.type='rsa'; opts.rsaBits=bits||4096; }
        else if (algo==='ed25519') { opts.type='ecc'; opts.curve='ed25519'; }
        else { opts.type='ecc'; opts.curve='brainpoolP384r1'; }
        const key = await openpgp.generateKey(opts);
        privPem = key.privateKey; pubPem = key.publicKey;
      } else throw new Error('openpgp unavailable');
    } catch {
      const fake = crypto.getRandomValues(new Uint8Array(bits||256));
      privPem = `-----BEGIN PGP PRIVATE KEY BLOCK-----\n${fmt(b64(fake))}\n-----END PGP PRIVATE KEY BLOCK-----\n`;
      pubPem  = `-----BEGIN PGP PUBLIC KEY BLOCK-----\n${fmt(b64(fake.slice(0,bits/4||64)))}\n-----END PGP PUBLIC KEY BLOCK-----\n`;
    }
  }
  const pname=`key_${algo}_sec.asc`, pubname=`key_${algo}_pub.asc`;
  FS[`${HOME}/.gnupg/${pname}`] = privPem;
  FS[`${HOME}/.gnupg/${pubname}`] = pubPem;
  downloadFile(pname, privPem);
  downloadFile(pubname, pubPem);
  return `[+] Keys generated and downloaded.\n    Private: ${pname}\n    Public:  ${pubname}`;
}

function downloadFile(fname, content) {
  const a = document.createElement('a');
  a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(content);
  a.download = fname; a.style.display = 'none';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

/* mysql interactive */
async function triggerMysql(user, pw, db, execQ, promptPw) {
  INP.disabled = true;
  if (promptPw) { print('Enter password: '); await sleep(400); }
  const USERS_ = { root:'TooMuchMassToPassThroughSecurity', webapp:'W3bApp#2019' };
  const ok = (user==='root'&&pw===USERS_.root) || (user==='webapp'&&pw===USERS_.webapp) || (user==='root'&&pw===''&&S.root);
  if (!ok && pw!=='') {
    print(`ERROR 1045 (28000): Access denied for user '${user}'@'localhost' (using password: YES)`, 'bad');
    INP.disabled = false; INP.focus(); return '';
  }
  if (!ok) {
    print(`ERROR 1045 (28000): Access denied for user '${user}'@'localhost' (using password: NO)`, 'bad');
    INP.disabled = false; INP.focus(); return '';
  }
  _mysql_cur_db = db || '';
  if (execQ) { print(mysqlExec(execQ)); INP.disabled=false; INP.focus(); return ''; }
  print(`Welcome to the MariaDB monitor.  Commands end with ; or \\g.
Your MariaDB connection id is ${rnd(10,99)}
Server version: 10.5.23-MariaDB-0+deb11u1 Debian 11

Type 'help;' or '\\h' for help. Type '\\c' to clear the current input statement.
`);
  S._mysql = true; setPrompt(); INP.disabled = false; INP.focus();
  return '';
}

function mysqlExec(q) {
  q = q.trim().replace(/;$/, '');
  const up = q.toUpperCase().trim();
  if (up === 'SHOW DATABASES' || up === 'SHOW SCHEMAS') {
    return `+--------------------+\n| Database           |\n+--------------------+\n| information_schema |\n| ctf_db             |\n| infra              |\n| mysql              |\n| performance_schema |\n+--------------------+\n5 rows in set (0.001 sec)`;
  }
  const useM = q.match(/^use\s+(\w+)$/i);
  if (useM) { _mysql_cur_db = useM[1]; return 'Database changed'; }
  const showTables = q.match(/^show\s+tables/i);
  if (showTables) {
    const tbl = MYSQL_DB[_mysql_cur_db];
    if (!tbl) return `ERROR 1049 (42000): Unknown database '${_mysql_cur_db}'`;
    const names = Object.keys(tbl);
    const pad = Math.max(16,...names.map(n=>n.length));
    return `+${'-'.repeat(pad+2)}+\n| ${'Tables_in_'+_mysql_cur_db}${' '.repeat(Math.max(0,pad-'Tables_in_'.length-_mysql_cur_db.length))} |\n+${'-'.repeat(pad+2)}+\n`
      + names.map(n=>`| ${n.padEnd(pad)} |`).join('\n')
      + `\n+${'-'.repeat(pad+2)}+\n${names.length} rows in set (0.001 sec)`;
  }
  const descM = q.match(/^(?:show\s+columns\s+from|describe|desc)\s+(\w+)/i);
  if (descM) {
    const tbl = MYSQL_DB[_mysql_cur_db]?.[descM[1]];
    if (!tbl) return `ERROR 1146 (42S02): Table '${_mysql_cur_db}.${descM[1]}' doesn't exist`;
    const w = Math.max(5,...tbl.cols.map(c=>c.length));
    return `+${'-'.repeat(w+2)}+\n| ${'Field'.padEnd(w)} |\n+${'-'.repeat(w+2)}+\n`
      + tbl.cols.map(c=>`| ${c.padEnd(w)} |`).join('\n')
      + `\n+${'-'.repeat(w+2)}+`;
  }
  const selM = q.match(/^select\s+(.+?)\s+from\s+(\w+)(?:\s+where\s+(.+))?/i);
  if (selM) {
    const tbl = MYSQL_DB[_mysql_cur_db]?.[selM[2]];
    if (!tbl) return `ERROR 1146 (42S02): Table '${_mysql_cur_db}.${selM[2]}' doesn't exist`;
    let rows = tbl.rows;
    if (selM[3]) {
      const wm = selM[3].match(/(\w+)\s*(=|!=|LIKE|>|<)\s*['"]?([^'"]+)['"]?/i);
      if (wm) {
        const ci = tbl.cols.indexOf(wm[1].toLowerCase());
        if (ci >= 0) rows = rows.filter(r => String(r[ci]).toLowerCase().includes(String(wm[3]).toLowerCase()));
      }
    }
    const cols = tbl.cols;
    const w = cols.map((_,i) => Math.max(cols[i].length,...rows.map(r=>String(r[i]??'NULL').length)));
    const sep = '+' + w.map(x=>'-'.repeat(x+2)).join('+') + '+';
    const hdr = '| ' + cols.map((c,i)=>c.padEnd(w[i])).join(' | ') + ' |';
    const data = rows.map(r => '| ' + r.map((v,i)=>String(v??'NULL').padEnd(w[i])).join(' | ') + ' |');
    return [sep,hdr,sep,...data,sep,`${rows.length} row${rows.length!==1?'s':''} in set (0.001 sec)`].join('\n');
  }
  if (up.startsWith('SELECT VERSION')) return `+----------------------------------+\n| version()                        |\n+----------------------------------+\n| 10.5.23-MariaDB-0+deb11u1        |\n+----------------------------------+\n1 row in set (0.000 sec)`;
  if (up.startsWith('SELECT USER'))  return `+-------------------+\n| user()            |\n+-------------------+\n| root@localhost    |\n+-------------------+\n1 row in set (0.000 sec)`;
  if (up.startsWith('SHOW VARIABLES')) return `# Variable listing omitted for brevity.\n# Try: SHOW VARIABLES LIKE 'version%'`;
  if (up.startsWith('SHOW PROCESSLIST')) return `+----+------+-----------+--------+---------+------+----------+------------------+\n| Id | User | Host      | db     | Command | Time | State    | Info             |\n+----+------+-----------+--------+---------+------+----------+------------------+\n|  1 | root | localhost | ${(_mysql_cur_db||'NULL').padEnd(6)} | Query   |    0 | starting | show processlist |\n+----+------+-----------+--------+---------+------+----------+------------------+`;
  if (up.startsWith('INSERT')||up.startsWith('UPDATE')||up.startsWith('DELETE')) return `Query OK, 1 row affected (0.001 sec)`;
  if (up.startsWith('CREATE')||up.startsWith('DROP')||up.startsWith('ALTER'))  return `Query OK, 0 rows affected (0.001 sec)`;
  return `ERROR 1064 (42000): You have an error in your SQL syntax near '${q.slice(0,30)}'`;
}

function handleMysqlLine(raw) {
  const t = raw.trim().replace(/;$/, '');
  if (!t) return;
  if (t.toLowerCase()==='exit'||t.toLowerCase()==='quit'||t==='\\q') {
    S._mysql = false; setPrompt(); print('Bye'); return;
  }
  print(mysqlExec(t));
}

/* linpeas */
async function triggerLinpeas() {
  INP.disabled = true;
  for (let i = 0; i < 20; i++) {
    await sleep(100);
    const j = 'exploring and finding vulnerabilities...'.split('').map(c=>Math.random()>.5?c.toUpperCase():c.toLowerCase()).join('');
    print(`[+] ${j}`, 'warn', true);
  }
  print('[+] Exploring and finding vulnerabilities... DONE.', 'ok');
  await sleep(400);
  print(`
════════════════════════════════════════════════════════════
 SYSTEM INFORMATION
════════════════════════════════════════════════════════════
  OS: Debian GNU/Linux 11 (bullseye) x86_64
  Kernel: 6.8.0-52-generic
  Hostname: ${HOSTNAME}
  User: ${S.user} (uid=1000, groups=sudo)
  PATH: /usr/local/bin:/usr/bin:/bin
  Uptime: 3 days, 7:12`);
  await sleep(500);
  print('\n════════════════════════════════════════════════════════════\n SUDO PRIVILEGES\n════════════════════════════════════════════════════════════');
  print(`  [!] Sudo version 1.9.5p2`, 'warn');
  print(`  [!] ${S.user} may run ALL commands as root (NOPASSWD)`, 'bad');
  await sleep(400);
  print('\n════════════════════════════════════════════════════════════\n SUID/SGID BINARIES\n════════════════════════════════════════════════════════════');
  for (const f of ['/usr/bin/sudo','/usr/bin/su','/usr/bin/passwd','/usr/bin/newgrp','/usr/bin/gpasswd'])
    print(`  ${f}`, 'warn');
  await sleep(400);
  print('\n════════════════════════════════════════════════════════════\n INTERESTING FILES\n════════════════════════════════════════════════════════════');
  print(`  [!] /home/kerem/.bash_history (contains mysql password!)`, 'bad');
  print(`  [!] /var/backups/shadow.bak (readable by kerem!)`, 'bad');
  print(`  [!] /var/www/html/index.html contains HTML comment with flag`, 'warn');
  await sleep(500);
  print('\n════════════════════════════════════════════════════════════\n CRITICAL VULNERABILITIES\n════════════════════════════════════════════════════════════');
  const vulns = [
    ['CVE-2026-CRYPTO',   'Too heavily invested in low-level internals and cryptography.',              'bad'],
    ['CVE-2026-NUTRITION','Severe physical weakness to spinach pancakes.',                             'bad'],
    ['PrivEsc Vector',    'Can be bribed with a good TryHackMe room.',                                 'warn'],
    ['CVE-WPS-PIXIE',     'Favourite vulnerability: Pixie-Dust. Used against own test routers.',      'bad'],
    ['Interesting file',  '/home/kerem/.bash_history (contains mysql password!)',                     'warn'],
  ];
  for (const [cve, desc, cl] of vulns) { await sleep(500); print(`  [!] ${cve.padEnd(32)} ${desc}`, cl); }
  INP.disabled = false; INP.focus();
}

/* sl */
async function triggerSL() {
  INP.disabled = true;
  const frames = [
    '      ====        ________                ___________   ',
    '  _D _|  |_______/        \\__I_I_____===__|_________|  ',
    '   |(_)---  |   H\\________/ |   |        |  |  ___  |  ',
    '   /     |  |   H  |  |     |   |        |  |  | |  |  ',
    '  |      |  |   H  |__|----|   |        |  |  |_|  |  ',
  ];
  for (let off = 0; off < 80; off++) {
    await sleep(55);
    print(frames.map(l => ' '.repeat(Math.max(0,off)) + l).join('\n'), 'warn', true);
  }
  INP.disabled = false; INP.focus();
}

/* snake */
function startSnake() {
  INP.disabled = true;
  const W=22,H=14;
  let snake=[{x:11,y:7}], dir={x:1,y:0};
  let food=spawnFood(), score=0, over=false;
  function spawnFood(){let p;do{p={x:rnd(0,W-1),y:rnd(0,H-1)};}while(snake.some(s=>s.x===p.x&&s.y===p.y));return p;}
  function draw(){
    let b=`Score: ${score} — Arrow keys: move   Q: quit\n`;
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        if(snake[0].x===x&&snake[0].y===y) b+='@';
        else if(snake.some(s=>s.x===x&&s.y===y)) b+='#';
        else if(food.x===x&&food.y===y) b+='*';
        else b+='.';
      }
      b+='\n';
    }
    print(b, '', true);
  }
  function step(){
    if(over)return;
    const h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
    if(h.x<0||h.x>=W||h.y<0||h.y>=H||snake.some(s=>s.x===h.x&&s.y===h.y)){
      over=true; clearInterval(iv);
      print(`GAME OVER — Score: ${score}`, 'bad');
      INP.disabled=false; INP.focus();
      document.removeEventListener('keydown',kh); return;
    }
    snake.unshift(h);
    if(h.x===food.x&&h.y===food.y){score++;food=spawnFood();}else snake.pop();
    draw();
  }
  function kh(e){
    if(over)return;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
    if(e.key==='ArrowUp'&&dir.y===0) dir={x:0,y:-1};
    if(e.key==='ArrowDown'&&dir.y===0) dir={x:0,y:1};
    if(e.key==='ArrowLeft'&&dir.x===0) dir={x:-1,y:0};
    if(e.key==='ArrowRight'&&dir.x===0) dir={x:1,y:0};
    if(e.key.toLowerCase()==='q'){
      over=true; clearInterval(iv);
      document.removeEventListener('keydown',kh);
      print(`Game ended. Score: ${score}`);
      INP.disabled=false; INP.focus();
    }
  }
  document.addEventListener('keydown', kh);
  draw();
  const iv = setInterval(step, 150);
}

/* kernel crash */
async function triggerCrash() {
  INP.disabled = true;
  for (const m of ['oh, you tried to run that...', "it won't work.", "of course it won't work.", 'oh, i am starting to feel something...', "it doesn't feel so goo.."]) {
    await sleep(900); print(m, 'mu');
  }
  const files = ['/boot/vmlinuz','/etc/passwd','/etc/shadow','/var/log/syslog','/usr/bin/sudo','/dev/sda1'];
  for (let i = 0; i < 42; i++) {
    const r = Math.random() > 0.4;
    print(r ? `rm: cannot remove '${files[i%files.length]}': Operation not permitted` : `removed '${files[i%files.length]}'`, r?'warn':'bad');
    await sleep(55);
  }
  print('[ KERNEL PANIC - NOT SYNCING: FATAL EXCEPTION IN INTERRUPT ]', 'bad');
  await sleep(3000); location.reload();
}

/* msfconsole */
/* ══════════════════════════════════════════════════════════════════════════
   METASPLOIT / METERPRETER — richer simulation
   ══════════════════════════════════════════════════════════════════════════ */
const MSF_BANNER = `
      .:okOOOkdc'           'cdkOOOko:.
    .xOOOOOOOOOOOOc       cOOOOOOOOOOOOx.
   :OOOOOOOOOOOOOOOk,   ,kOOOOOOOOOOOOOOO:
  'OOOOOOOOOkkkkOOOOO: :OOOOOOOO:    OOOO'

       =[ metasploit v6.3.55-dev                          ]
+ -- --=[ 2382 exploits - 1234 auxiliary - 415 post       ]
+ -- --=[ 1388 payloads - 46 encoders - 11 nops           ]
+ -- --=[ 9 evasion                                       ]

Metasploit tip: Use the edit command to open the current module
with $VISUAL or $EDITOR`;

/* generic monospace table renderer, aligned like msfconsole's own tables */
function msfTable(title, headers, rows) {
  const w = headers.map((h,i) => Math.max(h.length, ...rows.map(r => String(r[i]??'').length), 3));
  const line = w.map(x => '-'.repeat(x)).join('  ');
  const hdr  = headers.map((h,i) => h.padEnd(w[i])).join('  ');
  const body = rows.map(r => r.map((c,i) => String(c??'').padEnd(w[i])).join('  ')).join('\n');
  return (title ? title + '\n' + '='.repeat(title.length) + '\n\n' : '') + hdr + '\n' + line + (body ? '\n' + body : '');
}

/* fake exploit/auxiliary module catalogue used by `search` */
const MSF_MODULES = [
  ['0','exploit/windows/smb/ms17_010_eternalblue','2017-03-14','average','Yes','MS17-010 EternalBlue SMB Remote Windows Kernel Pool Corruption'],
  ['1','exploit/multi/handler','1999-01-01','normal','No','Generic Payload Handler'],
  ['2','auxiliary/scanner/smb/smb_ms17_010','2017-03-14','normal','Yes','MS17-010 SMB RCE Detection'],
  ['3','exploit/windows/smb/ms08_067_netapi','2008-10-28','great','Yes','MS08-067 Microsoft Server Service Relative Path Stack Corruption'],
  ['4','auxiliary/scanner/portscan/tcp','2000-01-01','normal','No','TCP Port Scanner'],
  ['5','exploit/multi/http/apache_normalize_path_rce','2021-10-05','excellent','Yes','Apache HTTP Server Path Traversal / RCE (CVE-2021-41773)'],
  ['6','auxiliary/scanner/ssh/ssh_login','2010-01-01','normal','No','SSH Login Check Scanner'],
  ['7','post/windows/gather/hashdump','2011-05-01','normal','No','Windows Gather Local and Domain Controller Account Password Hashes'],
  ['8','post/multi/recon/local_exploit_suggester','2015-04-13','normal','No','Multi Recon Local Exploit Suggester'],
];

/* ── fake Windows target filesystem for meterpreter fs commands ───────── */
/* Keys use real Windows single-backslash paths; lookups are case-insensitive. */
const MFS = {
  'C:\\': ['Windows','Users','ProgramData','Program Files','Program Files (x86)'],
  'C:\\Windows': ['System32','SysWOW64','Temp','win.ini'],
  'C:\\Windows\\System32': ['drivers','config','cmd.exe','calc.exe','notepad.exe'],
  'C:\\Users': ['Administrator','Public','kerem'],
  'C:\\Users\\Administrator': ['Desktop','Documents','Downloads','NTUSER.DAT'],
  'C:\\Users\\Administrator\\Desktop': ['root.txt','secret.txt','backup.zip'],
};
const MFS_FILES = {
  'C:\\Users\\Administrator\\Desktop\\root.txt': 'THM{3t3rn4lblu3_pwn3d_th3_b0x}\n',
  'C:\\Users\\Administrator\\Desktop\\secret.txt': 'Reminder: rotate the domain admin password after this engagement.\n',
};

/* case-insensitive index: lowercased path -> { key: realKey, children: [...] } */
const MFS_INDEX = {};
for (const [k, v] of Object.entries(MFS)) {
  MFS_INDEX[k.toLowerCase().replace(/\\$/,'')] = { key: k, children: v };
}
function mfsLookup(path) {
  const norm = path.toLowerCase().replace(/\\$/,'');
  return MFS_INDEX[norm] || null;
}
function mfsIsDir(path) {
  return !!mfsLookup(path);
}
const MFS_FILES_INDEX = {};
for (const [k, v] of Object.entries(MFS_FILES)) {
  MFS_FILES_INDEX[k.toLowerCase()] = { key: k, content: v };
}
function mfsFileLookup(path) {
  return MFS_FILES_INDEX[path.toLowerCase()] || null;
}

async function startMsf() {
  print('Starting the Metasploit Framework console...', 'mu');
  await sleep(1100);
  S.msfActive = true; S.msfModule = ''; S.msfModuleFull = ''; S.meterpreter = false;
  print(MSF_BANNER, 'bad');
  setPrompt();
}

async function handleMsf(raw) {
  const args = tokenize(raw); const cmd = args[0]||''; const rest = args.slice(1);

  if (cmd === 'exit' || cmd === 'quit') {
    S.msfActive = false; S.msfModule = ''; setPrompt();
    print('[*] Exiting the Metasploit Framework.');
  }

  else if (cmd === 'search') {
    const kw = rest.join(' ').toLowerCase();
    const hits = kw ? MSF_MODULES.filter(m => m[1].toLowerCase().includes(kw) || m[5].toLowerCase().includes(kw)) : MSF_MODULES;
    if (!hits.length) { print(`[-] No results from search`, 'bad'); return; }
    print(msfTable('Matching Modules', ['#','Name','Disclosure Date','Rank','Check',"Description"], hits), 'warn');
  }

  else if (cmd === 'use') {
    const m = rest.join(' ');
    const hit = MSF_MODULES.find(x => x[0]===m || x[1]===m || x[1].includes(m));
    if (hit) {
      S.msfModule = hit[1].replace(/^exploit\//,'').replace(/^auxiliary\//,'').replace(/^post\//,'');
      S.msfModuleFull = hit[1];
      if (hit[1].startsWith('exploit/'))
        print(`[*] No payload configured, defaulting to windows/x64/meterpreter/reverse_tcp`, 'mu');
      print(`${hit[1]} => ${hit[1].split('/').pop()}`);
    } else {
      print(`[-] Failed to load module: ${m}`, 'bad');
    }
    setPrompt();
  }

  else if (cmd === 'options' || cmd === 'show' && rest[0] === 'options') {
    if (!S.msfModule) { print('[-] No module selected.', 'bad'); return; }
    const isExploit = (S.msfModuleFull||'').startsWith('exploit/');
    let out = `Module options (${S.msfModuleFull}):\n\n`;
    out += msfTable(null, ['Name','Current Setting','Required','Description'], [
      ['RHOSTS', S.msfVars.RHOSTS, 'yes', 'The target host(s), see https://docs.metasploit.com/...'],
      ['RPORT',  S.msfVars.RPORT,  'yes', 'The target port'],
    ]);
    if (isExploit) {
      out += `\n\nPayload options (windows/x64/meterpreter/reverse_tcp):\n\n`;
      out += msfTable(null, ['Name','Current Setting','Required','Description'], [
        ['EXITFUNC','thread','yes','Exit technique (Accepted: \'\', seh, thread, process, none)'],
        ['LHOST', S.msfVars.LHOST, 'yes', 'The listen address (an interface may be used)'],
        ['LPORT', S.msfVars.LPORT, 'yes', 'The listen port'],
      ]);
      out += `\n\nExploit target:\n\n   Id  Name\n   --  ----\n   0   Automatic Targeting`;
    }
    print(out);
  }

  else if (cmd === 'show' && rest[0] === 'payloads') {
    print(msfTable('Compatible Payloads', ['#','Name','Disclosure Date','Rank','Check','Description'], [
      ['0','windows/x64/meterpreter/reverse_tcp','','normal','','Windows Meterpreter (Windows x64 Staged Reverse TCP)'],
      ['1','windows/x64/shell/reverse_tcp','','normal','','Windows Command Shell (Windows x64 Staged Reverse TCP)'],
    ]));
  }

  else if (cmd === 'show' && rest[0] === 'exploits') {
    print(msfTable('Exploits', ['#','Name','Disclosure Date','Rank','Check','Description'],
      MSF_MODULES.filter(m=>m[1].startsWith('exploit/'))));
  }

  else if (cmd === 'info') {
    if (!S.msfModule) { print('[-] No module selected.', 'bad'); return; }
    print(`       Name: ${S.msfModuleFull}\n     Module: ${S.msfModuleFull}\n   Platform: Windows\n       Arch: x64\n Privileged: Yes\n    License: Metasploit Framework License (BSD)\n       Rank: Average\n\nProvided by:\n  sleepya\n  Shadow Brokers\n  rapid7\n\nAvailable targets:\n  Id  Name\n  --  ----\n  0   Automatic Target\n\nBasic options:\n  Name    Current Setting  Required  Description\n  ----    ---------------  --------  -----------\n  RHOSTS  ${S.msfVars.RHOSTS}      yes       The target host(s)\n  RPORT   ${S.msfVars.RPORT}              yes       The target port`);
  }

  else if (cmd === 'set') {
    if (rest[0] && rest[1]) {
      S.msfVars[rest[0].toUpperCase()] = rest.slice(1).join(' ');
      print(`${rest[0].toUpperCase()} => ${rest.slice(1).join(' ')}`);
    } else print('[-] Usage: set <option> <value>', 'bad');
  }

  else if (cmd === 'unset') {
    if (rest[0]) { delete S.msfVars[rest[0].toUpperCase()]; print(`Unsetting ${rest[0].toUpperCase()}...`); }
  }

  else if (cmd === 'back') { S.msfModule=''; S.msfModuleFull=''; setPrompt(); print('[*] Back to the main console.'); }

  else if (cmd === 'sessions') {
    if (rest[0] === '-l' || !rest.length) {
      if (!S.msfSessions.length) { print('[*] No active sessions.'); return; }
      print(msfTable('Active sessions', ['Id','Name','Type','Information','Connection'],
        S.msfSessions.map(s => [s.id,'',s.type,s.info,s.tunnel])));
    } else if (rest[0] === '-i' && rest[1]) {
      const id = +rest[1]; const sess = S.msfSessions.find(s=>s.id===id);
      if (!sess) { print(`[-] Invalid session identifier: ${id}`, 'bad'); return; }
      S.meterpreter = true; S.msfSessionId = id; setPrompt();
      print(`[*] Starting interaction with ${id}...\n`, 'mu');
    } else if (rest[0] === '-k' && rest[1]) {
      const id = +rest[1];
      S.msfSessions = S.msfSessions.filter(s=>s.id!==id);
      print(`[*] Killing session ${id}`, 'warn');
    } else print('[-] Unknown sessions option.', 'bad');
  }

  else if (cmd === 'jobs') print(S.msfJobs?.length ? S.msfJobs.join('\n') : 'No active jobs.');

  else if (cmd === 'workspace') print('* default');

  else if (cmd === 'db_status') print('[*] Connected to msf. Connection type: postgresql.');

  else if (cmd === 'check') {
    if (!S.msfModule) { print('[-] No module selected.', 'bad'); return; }
    print(`[+] ${S.msfVars.RHOSTS}:${S.msfVars.RPORT} - The target is vulnerable.`, 'ok');
  }

  else if (cmd === 'run' || cmd === 'exploit') {
    if ((S.msfModuleFull||'').includes('ms17_010_eternalblue')) await triggerEternalBlue();
    else if (S.msfModule) print(`[*] Exploit completed, but no session was created.`, 'warn');
    else print('[-] Exploit failed: No target module loaded.', 'bad');
  }

  else if (cmd === 'help' || cmd === '?') {
    print(`Core Commands\n=============\n\n    Command       Description\n    -------       -----------\n    back          Move back from the current context\n    exit          Exit the console\n    help          Help menu\n    info          Displays information about one or more modules\n    jobs          Displays and manages jobs\n    search        Searches module names and descriptions\n    sessions      Dump session listings and display information\n    set           Sets a context-specific variable to a value\n    unset         Unsets one or more context-specific variables\n    use           Interact with a module by name or search term/index\n\nModule Commands\n===============\n\n    Command   Description\n    -------   -----------\n    options   Displays global options or for one or all modules\n    run       Runs the command\n    exploit   Launches an exploitation attempt\n    check     Check to see if a target is vulnerable\n    show      Displays modules of a given type, or all modules`);
  }

  else print(`[-] Unknown command: ${cmd}. Run the 'help' command for more details.`, 'bad');
}

/* ── Meterpreter: remote filesystem helpers ────────────────────────────── */
function mfsNorm(p) {
  if (!p) return S.meterCwd;
  // absolute Windows path, e.g. C:\\Users\\...
  if (/^[A-Za-z]:/.test(p)) return p.replace(/\\+/g, '\\').replace(/\\$/,'');
  if (p === '..' || p === '...') {
    const parts = S.meterCwd.split('\\');
    if (parts.length > 1) parts.pop();
    return parts.length > 1 ? parts.join('\\') : parts[0] + '\\';
  }
  const base = S.meterCwd.endsWith('\\') ? S.meterCwd : S.meterCwd + '\\';
  return base + p.replace(/\//g, '\\');
}


function handleMeterpreter(raw) {
  const args = tokenize(raw); const cmd = args[0]||''; const rest = args.slice(1);
  const sid = S.msfSessionId || 1;

  if (cmd === 'exit' || cmd === 'background' || cmd === 'bg') {
    S.meterpreter = false; setPrompt();
    print(`[*] Backgrounding session ${sid}...`, 'mu');
  }

  else if (cmd === 'getuid') print('Server username: NT AUTHORITY\\SYSTEM', 'ok');

  else if (cmd === 'sysinfo') print(
`Computer        : WIN-7-VULN
OS              : Windows 7 (6.1 Build 7601, Service Pack 1).
Architecture    : x64
System Language : en_US
Domain          : WORKGROUP
Logged On Users : 2
Meterpreter     : x64/windows`);

  else if (cmd === 'getsystem') {
    print('...got system (via technique 1).', 'mu');
    print('[+] Got system via technique 1 (Named Pipe Impersonation (In Memory/Admin)).', 'ok');
  }

  else if (cmd === 'hashdump' || (cmd==='run' && rest[0]==='post/windows/gather/hashdump')) {
    print('[*] Dumping password hashes...', 'mu');
    print(msfTable(null, ['User','RID','LM Hash','NT Hash'], [
      ['Administrator','500','aad3b435b51404eeaad3b435b51404ee','31d6cfe0d16ae931b73c59d7e0c089c0'],
      ['Guest','501','aad3b435b51404eeaad3b435b51404ee','31d6cfe0d16ae931b73c59d7e0c089c0'],
      ['kerem','1000','aad3b435b51404eeaad3b435b51404ee','c46b9e588fa0d112de6f59fd6d58eae3'],
    ]), 'ok');
  }

  else if (cmd === 'migrate') {
    const pid = rest[0] || '732';
    print(`[*] Migrating from ${rnd(1000,9999)} to ${pid}...`, 'mu');
    print(`[*] Migration completed successfully.`, 'ok');
  }

  else if (cmd === 'shell') {
    print('[*] Starting the payload handler...\n[*] Launching cmd.exe via CreateProcess...', 'mu');
    print('\nC:\\Windows\\system32>');
  }

  else if (cmd === 'upload') {
    const f = rest[0] || 'payload.exe';
    print(`[*] Uploading  : ${f} -> C:\\Windows\\Temp\\${f.split('/').pop()}`, 'mu');
    print(`[*] Uploaded ${rnd(2000,900000)} bytes`, 'ok');
  }

  else if (cmd === 'download') {
    const f = rest[0] || 'secret.txt';
    const full = mfsNorm(f);
    const base = full.split(/[\\/]/).pop();
    print(`[*] Downloading: ${full} -> ./${base}`, 'mu');
    print(`[*] Downloaded ${rnd(100,20000)} bytes`, 'ok');
  }

  else if (cmd === 'pwd' || cmd === 'getwd') print(S.meterCwd);

  else if (cmd === 'cd') {
    const target = mfsNorm(rest[0]);
    const hit = mfsLookup(target);
    if (hit) { S.meterCwd = hit.key; }
    else print(`[-] stdapi_fs_chdir: Operation failed: The system cannot find the path specified.`, 'bad');
  }

  else if (cmd === 'ls' || cmd === 'dir') {
    const target = mfsNorm(rest[0]);
    const hit = mfsLookup(target);
    if (!hit) { print(`[-] stdapi_fs_stat: Operation failed: The system cannot find the file specified.`, 'bad'); return; }
    print(`Listing: ${hit.key}\n${'='.repeat(('Listing: '+hit.key).length)}\n`);
    print(msfTable(null, ['Mode','Size','Type','Last modified','Name'], hit.children.map(n => {
      const isDir = mfsIsDir(hit.key + '\\' + n) || !n.includes('.');
      return [isDir?'40777/rwxrwxrwx':'100666/rw-rw-rw-', isDir?'0':String(rnd(200,90000)), isDir?'dir':'fil', '2026-11-11 00:00:00 +0000', n];
    })));
  }

  else if (cmd === 'cat') {
    const full = mfsNorm(rest[0]);
    const hitFile = mfsFileLookup(full);
    if (hitFile) print(hitFile.content, 'ok');
    else print(`[-] stdapi_fs_stat: Operation failed: The system cannot find the file specified.`, 'bad');
  }

  else if (cmd === 'rm' || cmd === 'del') print(`[*] Deleted ${rest[0]||'file'}`, 'warn');

  else if (cmd === 'mkdir') print(`Creating directory: ${mfsNorm(rest[0])}`);

  else if (cmd === 'ps') print(msfTable('Process List', ['PID','PPID','Name','Arch','Session','User','Path'], [
    ['444','4','smss.exe','x64','0','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\smss.exe'],
    ['528','520','csrss.exe','x64','0','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\csrss.exe'],
    ['584','528','winlogon.exe','x64','1','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\winlogon.exe'],
    ['732','584','services.exe','x64','0','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\services.exe'],
    ['888','732','svchost.exe','x64','0','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\svchost.exe'],
    [String(S.meterPid||1492),'888','explorer.exe','x64','1','WIN-7-VULN\\Administrator','C:\\Windows\\explorer.exe'],
    ['2044','1492','spoolsv.exe','x64','0','NT AUTHORITY\\SYSTEM','C:\\Windows\\System32\\spoolsv.exe'],
  ]));

  else if (cmd === 'getpid') print(`Current pid: ${S.meterPid||1492}`);

  else if (cmd === 'kill') print(`Killing: ${rest[0]||'1492'}`, 'warn');

  else if (cmd === 'ipconfig' || cmd === 'ifconfig') print(
`Interface  1
============
Name         : Software Loopback Interface 1
Hardware MAC : 00:00:00:00:00:00
MTU          : 4294967295
IPv4 Address : 127.0.0.1
IPv4 Netmask : 255.0.0.0

Interface 11
============
Name         : Intel(R) 82574L Gigabit Network Connection
Hardware MAC : 08:00:27:8c:13:59
MTU          : 1500
IPv4 Address : 10.48.190.193
IPv4 Netmask : 255.255.255.0`);

  else if (cmd === 'route') print(msfTable('IPv4 network routes', ['Subnet','Netmask','Gateway','Metric','Interface'], [
    ['0.0.0.0','0.0.0.0','10.48.190.1','266','11'],
    ['10.48.190.0','255.255.255.0','0.0.0.0','266','11'],
    ['127.0.0.0','255.0.0.0','0.0.0.0','306','1'],
  ]));

  else if (cmd === 'idletime') print(`User has been idle for: ${rnd(1,47)} mins, ${rnd(0,59)} secs`);

  else if (cmd === 'localtime') print(new Date().toString());

  else if (cmd === 'getenv') print(rest.length
    ? rest.map(v => `${v} : ${v==='COMPUTERNAME'?'WIN-7-VULN':v==='USERNAME'?'Administrator':'%'+v+'%'}`).join('\n')
    : 'Usage: getenv VAR [VAR2 ...]');

  else if (cmd === 'clearev') {
    print('[*] Wiping 342 records from Application...', 'mu');
    print('[*] Wiping 97 records from System...', 'mu');
    print('[*] Wiping 18 records from Security...', 'ok');
  }

  else if (cmd === 'keyscan_start') print('Starting the keystroke sniffer...', 'ok');
  else if (cmd === 'keyscan_dump')  print('Dumping captured keystrokes...\n<Return> Administrator <Return> P@ssw0rd!2024 <Return>');
  else if (cmd === 'keyscan_stop')  print('Stopping the keystroke sniffer...', 'ok');

  else if (cmd === 'screenshot') {
    print(`Screenshot saved to: /home/kerem/${rnd(10000000,99999999)}.jpeg`, 'ok');
    print('[*] (Rendering suppressed in this simulated session)', 'mu');
  }

  else if (cmd === 'webcam_list') print('No webcams were found.', 'warn');
  else if (cmd === 'webcam_snap') print('[-] No webcam specified and the default (-i 1) was not found.', 'bad');

  else if (cmd === 'enumdesktops') print('Enumerating all accessible desktops\nWinSta0\\Default\nWinSta0\\Disconnect\nWinSta0\\Winlogon');
  else if (cmd === 'getdesktop')   print('Session 1\\WinSta0\\Default');

  else if (cmd === 'timestomp') print(`[*] Setting MACE attributes on ${rest[0]||'file'}`, 'warn');

  else if (cmd === 'execute') print(`Process ${rnd(1000,9999)} created.`, 'ok');

  else if (cmd === 'run') print(`[*] Running module against WIN-7-VULN...\n[+] Post module execution completed`, 'ok');

  else if (cmd === 'irb') print('[*] Starting IRB shell\n[*] You are in the "client" (session) object\n\n>>');

  else if (cmd === 'help' || cmd === '?') print(
`Core Commands
=============
    background    Backgrounds the current session
    exit          Terminate the Meterpreter session
    help          Displays this help menu
    irb           Open an interactive Ruby shell
    sysinfo       Gets information about the remote system
    getuid        Get the user the server is running as

Process Commands
=================
    getpid        Get the current process identifier
    getsystem     Attempt to elevate your privilege
    kill          Terminate a process
    migrate       Migrate the server to another process
    ps            List running processes
    shell         Drop into a system command shell

File system Commands
=====================
    cat           Read the contents of a file
    cd            Change directory
    download      Download a file
    ls / dir      List files
    mkdir         Make directory
    pwd / getwd   Print working directory
    rm / del      Delete a file
    upload        Upload a file

Networking Commands
====================
    ipconfig      Display network interfaces
    route         View network routes

System Commands
=================
    clearev       Clear the event log
    getenv        Get one or more environment variables
    idletime      Returns the number of seconds the remote user has been idle
    localtime     Displays the target system's local date and time

User interface Commands
=========================
    enumdesktops  List all accessible desktops
    getdesktop    Get the current meterpreter desktop
    keyscan_dump  Dump the keystroke buffer
    keyscan_start Start capturing keystrokes
    keyscan_stop  Stop capturing keystrokes
    screenshot    Grab a screenshot of the interactive desktop

Webcam Commands
================
    webcam_list   List webcams
    webcam_snap   Take a snapshot from the specified webcam

Password database Commands
============================
    hashdump      Dump the contents of the SAM database

Timestomp Commands
===================
    timestomp     Manipulate file MACE attributes`);

  else print(`[-] Unknown command: ${cmd}.`, 'bad');
}

async function triggerEternalBlue() {
  const rh = S.msfVars.RHOSTS, lh = S.msfVars.LHOST, lp = S.msfVars.LPORT;
  const seq = [
    [`[*] Started reverse TCP handler on ${lh}:${lp} `, ''],
    [`[*] ${rh}:445 - Using auxiliary/scanner/smb/smb_ms17_010 as check`, ''],
    [`[+] ${rh}:445 - Host is likely VULNERABLE to MS17-010! - Windows 7 Professional 7601 Service Pack 1 x64`, 'ok'],
    [`[*] ${rh}:445 - Scanned 1 of 1 hosts (100% complete)`, ''],
    [`[*] ${rh}:445 - Connecting to target for exploitation.`, ''],
    [`[+] ${rh}:445 - Connection established for exploitation.`, 'ok'],
    [`[*] ${rh}:445 - CORE raw buffer dump (42 bytes)`, ''],
    [`[*] ${rh}:445 - 0x00000000  57 69 6e 64 6f 77 73 20 37 20 50 72 6f 66 65 73  Windows 7 Profes`, ''],
    [`[+] ${rh}:445 - Target arch selected valid for arch indicated by DCE/RPC reply`, 'ok'],
    [`[*] ${rh}:445 - Trying exploit with 12 Groom Allocations.`, ''],
    [`[*] ${rh}:445 - Sending all but last fragment of exploit packet`, ''],
    [`[+] ${rh}:445 - Sending SMBv2 buffers`, 'ok'],
    [`[+] ${rh}:445 - ETERNALBLUE overwrite completed successfully (0xC000000D)!`, 'ok'],
    [`[*] ${rh}:445 - Sending egg to corrupted connection.`, ''],
    [`[*] Sending stage (203846 bytes) to ${rh}`, ''],
  ];
  for (const [msg, cl] of seq) {
    await sleep(170 + rnd(0, 70));
    print(msg, cl);
  }
  await sleep(250);

  const id = (S.msfSessions.at(-1)?.id || 0) + 1;
  const tunnel = `${lh}:${lp} -> ${rh}:${rnd(49150,49999)}`;
  const opened = new Date().toISOString().replace('T',' ').slice(0,19) + ' +0000';
  S.msfSessions.push({ id, type:'meterpreter x64/windows', info:'NT AUTHORITY\\SYSTEM @ WIN-7-VULN', tunnel, opened });
  S.meterPid = rnd(1200,4800);
  S.meterCwd = 'C:\\Windows\\system32';

  print(`[*] Meterpreter session ${id} opened (${tunnel}) at ${opened}`, 'ok');
  print(`[+] ${rh}:445 - =-=-=-=-=-=-=-=-=-=-=WIN-=-=-=-=-=-=-=-=-=-=-=`, 'ok');
  await sleep(200);

  /* nicely framed session banner, like a real msf console would show */
  printRaw(
`<pre style="margin:.6em 0;padding:.6em .9em;border:1px solid var(--ok,#2ecc71);border-radius:6px;background:rgba(46,204,113,.06);white-space:pre-wrap">`+
`<span class="ok" style="font-weight:bold">╔══════════════════════════════════════════════════════════╗
║  METERPRETER SESSION ${String(id).padEnd(2)}  OPENED                            ║
╚══════════════════════════════════════════════════════════╝</span>
  Target      : ${rh} (WIN-7-VULN)
  Tunnel      : ${tunnel}
  Opened      : ${opened}
  Payload     : windows/x64/meterpreter/reverse_tcp
  Integrity   : NT AUTHORITY\\SYSTEM

  Type 'help' for the Meterpreter command reference, or 'background' to
  return to msf6 without closing the session.</pre>`);

  S.meterpreter = true; S.msfSessionId = id; setPrompt();
}


/* airodump */
async function triggerAirodump() {
  INP.disabled = true;
  const nets = [
    {bssid:'AA:BB:CC:DD:EE:01',ch:1, essid:'HomeWiFi',       enc:'WPA2',pwr:'-45',beacons:123,data:45},
    {bssid:'AA:BB:CC:DD:EE:02',ch:6, essid:'Guest_Network',  enc:'WPA2',pwr:'-67',beacons:89, data:12},
    {bssid:'AA:BB:CC:DD:EE:03',ch:11,essid:'Office_5G',      enc:'WPA3',pwr:'-32',beacons:456,data:234},
    {bssid:'AA:BB:CC:DD:EE:04',ch:1, essid:'Neighbor_WiFi',  enc:'WPA', pwr:'-78',beacons:34, data:5},
    {bssid:'AA:BB:CC:DD:EE:05',ch:6, essid:'IoT_Devices',    enc:'WPA2',pwr:'-55',beacons:201,data:67},
    {bssid:'AA:BB:CC:DD:EE:06',ch:11,essid:'Starbucks_WiFi', enc:'Open',pwr:'-88',beacons:567,data:890},
  ];
  const stations = [
    {bssid:'AA:BB:CC:DD:EE:01',station:'11:22:33:44:55:66',pwr:'-45',probe:'HomeWiFi'},
    {bssid:'AA:BB:CC:DD:EE:01',station:'11:22:33:44:55:77',pwr:'-55',probe:''},
    {bssid:'AA:BB:CC:DD:EE:03',station:'11:22:33:44:55:88',pwr:'-32',probe:'Office_5G'},
  ];
  print('<span style="color:var(--ok)">Starting airodump-ng on wlan0mon...</span>');
  for (let prog = 0; prog <= 100; prog += 4) {
    await sleep(140);
    const vis = nets.slice(0, Math.floor(prog/100*nets.length)+1);
    const vst = stations.slice(0, Math.floor(prog/100*stations.length)+1);
    let html = `<span style="color:var(--ok)"> CH ${rnd(1,13)} ][ Elapsed: ${Math.floor(prog/100*18)}s ][ 2026-11-11 21:37</span>\n\n`;
    html += `<span style="color:var(--warn)"> BSSID              PWR  Beacons  #Data  CH   ENC   ESSID</span>\n`;
    for (const n of vis) html += ` ${n.bssid}  ${n.pwr}   ${String(n.beacons).padEnd(6)} ${String(n.data).padEnd(6)} ${String(n.ch).padEnd(4)} ${n.enc.padEnd(5)} ${n.essid}\n`;
    if (vst.length) {
      html += `\n<span style="color:var(--warn)"> BSSID              STATION            PWR   PROBE</span>\n`;
      for (const s of vst) html += ` ${s.bssid}  ${s.station}  ${s.pwr}  ${s.probe}\n`;
    }
    html += `\n[${'█'.repeat(Math.floor(prog/100*30))}${'░'.repeat(30-Math.floor(prog/100*30))}] ${prog}%`;
    printRaw(html, true);
  }
  INP.disabled = false; INP.focus();
}

/* aireplay */
async function triggerAireplay() {
  INP.disabled = true;
  const target = 'AA:BB:CC:DD:EE:01';
  const sts = ['11:22:33:44:55:66','11:22:33:44:55:77','11:22:33:44:55:88'];
  print(`<span style="color:var(--warn)">Starting aireplay-ng deauth on HomeWiFi (${target})</span>`);
  for (let sent = 1; sent <= 64; sent++) {
    await sleep(75);
    const isBcast = sent%5===0;
    const dst = isBcast ? 'FF:FF:FF:FF:FF:FF' : sts[sent%sts.length];
    const cl = isBcast ? 'var(--warn)' : 'var(--ok)';
    printRaw(`<span style="color:${cl}">[ ${String(sent).padStart(3)} | 64 ]  ${isBcast?'📡':'🎯'} DeAuth to ${dst} (frame ${rnd(1000,9999)})</span>`, true);
  }
  print('[✓] Deauth completed! Waiting for WPA2 handshake capture...', 'ok');
  await sleep(400);
  print('[✓] WPA2 handshake captured: wpa_handshake.cap', 'ok');
  INP.disabled = false; INP.focus();
}

/* aircrack */
async function triggerAircrack() {
  INP.disabled = true;
  const pws = ['12345678','password123','qwerty','letmein','admin123','wifi2024','hackme','summer','dragon','master'];
  const found = 'hacktheworld2024';
  print('<span style="color:var(--ok)">Starting aircrack-ng on wpa_handshake.cap...</span>');
  print('<span style="color:var(--mu)">Loading wordlist... /usr/share/wordlists/rockyou.txt (14344392 passwords)</span>');
  await sleep(300);
  for (let i = 0; i < 48; i++) {
    await sleep(90);
    const pw = i < pws.length ? pws[i] : rhex(4)+rnd(1000,9999);
    const prog = Math.floor(i/47*100);
    printRaw(`<span style="color:var(--mu)">Testing: ${pw.padEnd(20)}</span> [${'█'.repeat(Math.floor(prog/100*20))}${'░'.repeat(20-Math.floor(prog/100*20))}] ${prog}%`, true);
  }
  print(`\n[✓] KEY FOUND! [ ${found} ]`, 'ok');
  print(`[+] Master Key  : ${rhex(32)}`, 'ok');
  print(`[+] Transient K : ${rhex(32)}`, 'ok');
  print(`[+] PMK         : ${rhex(16)}`, 'ok');
  INP.disabled = false; INP.focus();
}

/* ══════════════════════════════════════════════════════════════════════════
   SHELL PIPELINE ENGINE
   ══════════════════════════════════════════════════════════════════════════ */
function tokenize(s) {
  return (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map(t =>
    /^(["']).*\1$/.test(t) && t.length > 1 ? t.slice(1,-1) : t);
}


/* ══════════════════════════════════════════════════════════════════════════
   SHELL PIPELINE ENGINE
   ══════════════════════════════════════════════════════════════════════════ */
function tokenize(s) {
  const tokens = [];
  let cur = '', inS = false, inD = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" && !inD) { inS = !inS; continue; }
    if (c === '"' && !inS) { inD = !inD; continue; }
    if (!inS && !inD && c === ' ') { if (cur) { tokens.push(cur); cur = ''; } continue; }
    cur += c;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

/* Expand $VAR, ~, simple globs */
function expand(token) {
  let t = token;
  // Only expand known shell variables — do NOT expand $1 $2 $NF etc
  // Those are awk/field references and must pass through untouched.
  // Also preserve $0 (awk record) and all numeric $N references.
  t = t.replace(/\$(\w+)/g, (match, v) => {
    if (v === 'HOME')     return HOME;
    if (v === 'USER')     return S.user;
    if (v === 'PWD')      return S.cwd;
    if (v === 'HOSTNAME') return HOSTNAME;
    if (v === 'SHELL')    return '/bin/bash';
    if (v === 'TERM')     return 'xterm-256color';
    if (v === 'LANG')     return 'en_US.UTF-8';
    if (v === 'PATH')     return '/usr/local/bin:/usr/bin:/bin';
    // Numeric ($1, $2 …) and awk special vars ($NF, $0) — keep as-is
    return match;
  });
  // ~/
  if (t === '~' || t.startsWith('~/')) t = HOME + t.slice(1);
  return t;
}

/* Split raw line on unquoted |, ;, &&, || — returns [{op, seg}] */
function splitLine(raw) {
  const parts = [];
  let cur = '', inS = false, inD = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === "'" && !inD) { inS = !inS; cur += c; continue; }
    if (c === '"' && !inS) { inD = !inD; cur += c; continue; }
    if (!inS && !inD) {
      // check two-char operators first
      const two = raw.slice(i, i+2);
      if (two === '&&' || two === '||') {
        if (cur.trim()) parts.push({ op: 'cmd', seg: cur.trim() });
        parts.push({ op: two, seg: null }); cur = ''; i++; continue;
      }
      if (c === ';') {
        if (cur.trim()) parts.push({ op: 'cmd', seg: cur.trim() });
        parts.push({ op: ';', seg: null }); cur = ''; continue;
      }
      if (c === '|' && raw[i+1] !== '|') {
        if (cur.trim()) parts.push({ op: 'pipe', seg: cur.trim() });
        cur = ''; continue;
      }
    }
    cur += c;
  }
  if (cur.trim()) parts.push({ op: 'cmd', seg: cur.trim() });
  return parts;
}

async function execLine(raw, ctxOverride = {}) {
  if (!raw || !raw.trim()) return '';
  const parts = splitLine(raw.trim());
  // Group into pipelines separated by ; && ||
  // parts alternates: {op:'cmd'/'pipe', seg} and {op:'&&'/'||'/';', seg:null}
  const pipelines = []; // [{cond, segments:[]}]
  let curPipe = { cond: null, segments: [] };
  for (const p of parts) {
    if (p.op === 'cmd' || p.op === 'pipe') {
      curPipe.segments.push(p.seg);
    } else {
      // operator ends current pipeline, starts next
      pipelines.push(curPipe);
      curPipe = { cond: p.op, segments: [] };
    }
  }
  if (curPipe.segments.length) pipelines.push(curPipe);

  const seqOutputs = [];
  let lastResult = '', lastOk = true;
  let onlySeq = pipelines.every(p => !p.cond || p.cond === ';');
  for (const pipeline of pipelines) {
    if (pipeline.cond === '&&' && !lastOk) { continue; }
    if (pipeline.cond === '||' &&  lastOk) { continue; }
    lastResult = await execPipeline(pipeline.segments, ctxOverride);
    lastOk = lastResult !== '__FAIL__';
    if (lastResult === '__FAIL__') lastResult = '';
    // collect outputs only for semicolon-separated commands (not && ||)
    if (!pipeline.cond || pipeline.cond === ';') {
      if (lastResult.trim()) seqOutputs.push(lastResult);
    }
  }
  if (onlySeq && seqOutputs.length > 1) return seqOutputs.join('\n');
  return lastResult;
}

async function execPipeline(segments, ctxOverride = {}) {
  if (!segments.length) return '';
  let stdin = null;
  let out = '';
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    // Handle 2>/dev/null silently
    const cleanSeg = seg.replace(/2>\/dev\/null/g, '').replace(/2>&1/g, '').trim();
    const args = tokenize(cleanSeg).map(expand).filter(Boolean);
    if (!args.length) continue;
    const ctx = { stdin, root: S.root || !!ctxOverride.root, ...ctxOverride };
    out = await runCmd(args, ctx);
    stdin = typeof out === 'string' ? out : '';
  }
  return out ?? '';
}

async function runCmd(args, ctx) {
  if (!args.length) return '';
  let [name, ...rest] = args;

  // Handle variable assignments like FOO=bar cmd
  while (/^[A-Za-z_][A-Za-z0-9_]*=/.test(name)) {
    name = rest.shift() || '';
    if (!name) return '';
  }

  // Alias expansion (once, no infinite loops)
  if (S.aliases[name] && !ctx._noalias) {
    const expanded = [...tokenize(S.aliases[name]), ...rest];
    return runCmd(expanded, { ...ctx, _noalias: true });
  }

  // ./ execution
  if (name.startsWith('./') || (name.startsWith('/') && name.includes('bin'))) {
    const baseName = name.startsWith('./') ? name.slice(2) : name.split('/').pop();
    const p = name.startsWith('./') ? resolvePath(name) : name;
    if (name.startsWith('./')) {
      if (!(p in FS)) return `bash: ${name}: No such file or directory`;
      if (!EXE.has(p))  return `bash: ${name}: Permission denied`;
      if (p.endsWith('/linpeas.sh')) { await triggerLinpeas(); return ''; }
      return `bash: ${name}: cannot execute binary file: Exec format error`;
    }
    // /usr/bin/X → treat as command X
    if (CMD[baseName]) return runCmd([baseName, ...rest], ctx);
    return `bash: ${name}: command not found`;
  }

  // --help / --version shortcuts
  if (rest[0] === '--help'    && CMD[name]) return manual(name);
  if (rest[0] === '--version' && CMD[name] && !['git','vim','nano','python3','pip3','mysql','openssl','gpg','ssh-keygen','nmap','curl','wget'].includes(name))
    return `${name} (GNU coreutils) 8.32\nCopyright (C) 2020 Free Software Foundation, Inc.`;

  const cmd = CMD[name];
  if (!cmd) return `bash: ${name}: command not found. Type 'help' for the list of commands.`;

  try {
    const r = await cmd.fn(rest, ctx);
    // cmd can return: string | undefined | null | void
    // su/cd/exit return undefined and mutate S directly — that's fine
    return (r === null || r === undefined) ? '' : String(r);
  } catch(e) {
    const msg = typeof e === 'string' ? e : (e.message || String(e));
    return `${name}: ${msg}`;
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   TERMINAL UI
   ══════════════════════════════════════════════════════════════════════════ */
const OUT    = $('#term-out');
const INP    = $('#term-in');
const PROMPT = $('#term-prompt');
const MODAL  = $('#tmodal');

let _inited = false, _authPassed = false;

const ASCII_BANNER = `
  ██████╗  ██████╗ ██████╗ ████████╗███████╗ ██████╗ ██╗     ██╗ ██████╗
  ██╔══██╗██╔═══██╗██╔══██╗╚══██╔══╝██╔════╝██╔═══██╗██║     ██║██╔═══██╗
  ██████╔╝██║   ██║██████╔╝   ██║   █████╗  ██║   ██║██║     ██║██║   ██║
  ██╔═══╝ ██║   ██║██╔══██╗   ██║   ██╔══╝  ██║   ██║██║     ██║██║   ██║
  ██║     ╚██████╔╝██║  ██║   ██║   ██║     ╚██████╔╝███████╗██║╚██████╔╝
  ╚═╝      ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚═╝      ╚═════╝ ╚══════╝╚═╝ ╚═════╝`;

function print(text, cls = '', replace = false) {
  if (!OUT) return;
  if (replace) {
    const last = OUT.lastElementChild;
    if (last) { last.innerHTML = text; OUT.scrollTop = OUT.scrollHeight; return; }
  }
  const d = document.createElement('div');
  d.style.cssText = "white-space:pre-wrap;word-break:break-word;min-height:1.2em;font-family:'JetBrains Mono',monospace;font-size:.88rem;line-height:1.45";
  if (cls) d.className = cls;
  d.innerHTML = text;
  OUT.append(d);
  while (OUT.childElementCount > 1200) OUT.firstElementChild.remove();
  OUT.scrollTop = OUT.scrollHeight;
}

function printRaw(html, replace = false) { print(html, '', replace); }

function promptText() {
  const cwd = S.cwd;
  const d = cwd === HOME ? '~' : cwd.startsWith(HOME+'/') ? '~'+cwd.slice(HOME.length) : cwd;
  if (S.meterpreter) return `meterpreter ${S.msfSessionId||1} >`;
  if (S.msfActive)   return S.msfModule ? `msf6 exploit(${S.msfModule.split('/').pop()}) >` : 'msf6 >';
  if (S._mysql)      return `MariaDB [${_mysql_cur_db||'(none)'}]>`;
  return `${S.user}@${HOSTNAME}:${d}${S.root ? '#' : '$'}`;
}

function setPrompt() {
  if (!PROMPT) return;
  const cwd = S.cwd;
  const d = cwd === HOME ? '~' : cwd.startsWith(HOME+'/') ? '~'+cwd.slice(HOME.length) : cwd;

  if (S.meterpreter) {
    const id = S.msfSessionId || 1;
    PROMPT.innerHTML = `<span class="bad" style="font-weight:bold">meterpreter</span> <span class="mu">${id}</span> <span class="bad">&gt;</span>`;
    PROMPT.className = '';
  } else if (S.msfActive) {
    const mod = S.msfModule
      ? ` <span class="bad">exploit(${S.msfModule.split('/').pop()})</span>` : '';
    PROMPT.innerHTML = `<span style="font-weight:bold">msf6</span>${mod} <span class="bad">&gt;</span>`;
    PROMPT.className = '';
  } else if (S._mysql) {
    PROMPT.innerHTML = `<span class="warn">MariaDB [${_mysql_cur_db||'(none)'}]&gt;</span>`;
    PROMPT.className = '';
  } else {
    PROMPT.textContent = `${S.user}@${HOSTNAME}:${d}${S.root ? '#' : '$'}`;
    PROMPT.className = S.root ? 'root' : '';
  }
}

async function submit(line) {
  // Print the prompt line + command
  const pt = promptText();
  print(`<span class="mu">${escH(pt)}</span> ${escH(line)}`);

  if (!line.trim()) { INP.value = ''; return; }

  // History
  if (S.hist.at(-1) !== line) S.hist.push(line);
  S.hi = S.hist.length;

  INP.disabled = true;

  /* ── auth phase ─────────────────────────────────── */
  if (!_authPassed) {
    if (['yes','y','tak','sure','ok','yep'].includes(line.trim().toLowerCase())) {
      _authPassed = true;
      print('[+] SSH authentication successful.', 'ok');
      print(ASCII_BANNER, 'ok');
      print(`\nLinux ${HOSTNAME} 6.8.0-52-generic #53-Ubuntu SMP PREEMPT_DYNAMIC x86_64\n\nLast login: Mon Nov 10 23:59:00 2026 from 192.168.1.1\n`, 'mu');
      print("Type <span class='ok'>help</span> for available commands, <span class='ok'>neofetch</span> for system info.\n");
      setPrompt();
    } else {
      print('[-] Session rejected. Type <span class="ok">yes</span> to authenticate.', 'bad');
    }
    INP.disabled = false; INP.value = ''; INP.focus(); return;
  }

  /* ── special REPL modes ─────────────────────────── */
  if (S.meterpreter) { await handleMeterpreter(line); INP.disabled=false; INP.value=''; setPrompt(); INP.focus(); return; }
  if (S.msfActive)   { await handleMsf(line);          INP.disabled=false; INP.value=''; setPrompt(); INP.focus(); return; }
  if (S._mysql)      { handleMysqlLine(line);          INP.disabled=false; INP.value=''; setPrompt(); INP.focus(); return; }

  /* ── normal command execution ───────────────────── */
  try {
    const result = await execLine(line);
    if (result && result !== '__EXIT_FAIL__') print(result);
  } catch(e) {
    print(`bash: ${e.message || e}`, 'bad');
  }

  INP.disabled = false; INP.value = ''; setPrompt(); INP.focus();
}

function escH(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ── Tab autocomplete ─────────────────────────────── */
function commonPrefix(lst) {
  return lst.reduce((p,s) => { while (s.length && !s.startsWith(p)) p = p.slice(0,-1); return p; }, lst[0]||'');
}

function complete() {
  const val = INP.value;
  const parts = val.split(/\s+/);
  const last  = parts.pop() || '';
  const isFirstWord = parts.every(p => !p);

  if (isFirstWord) {
    // command completion
    const m = Object.keys(CMD).filter(x => x.startsWith(last));
    if (!m.length) return;
    const cp = commonPrefix(m);
    if (m.length > 1 && cp === last) print(m.join('  '), 'mu');
    INP.value = [...parts, cp].filter(Boolean).join(' ') + (m.length===1 ? ' ' : '');
  } else {
    // file/path completion
    const dirPart  = last.includes('/') ? last.slice(0, last.lastIndexOf('/')+1) : '';
    const basePart = last.slice(dirPart.length);
    const lookDir  = dirPart ? resolvePath(dirPart) : S.cwd;
    const pool     = lsDir(lookDir+'/').map(([n,d]) => n+(d?'/':''));
    const m        = pool.filter(x => x.startsWith(basePart));
    if (!m.length) return;
    const cp = commonPrefix(m);
    if (m.length > 1 && cp === basePart) print(m.join('  '), 'mu');
    const newLast = dirPart + cp;
    INP.value = [...parts.filter(Boolean), newLast].join(' ') + (m.length===1 ? ' ' : '');
  }
}

/* ── open/close ───────────────────────────────────── */
function openT() {
  MODAL.classList.add('open');
  if (!_inited) {
    _inited = true;
    setTimeout(() => {
      print('Connecting to portfolio remote daemon...', 'mu');
      print(`Connection established. Fingerprint: SHA256:${rhex(16)}`);
      print(`Would you like a more engaging terminal experience? <span class="ok">(yes/no)</span>: `);
    }, 350);
  }
  setPrompt();
  setTimeout(() => INP.focus(), 50);
}

function closeT() { MODAL.classList.remove('open'); }

window.promptTerminal = openT;
window.closeTerminal  = closeT;

/* ── events ───────────────────────────────────────── */
$('#term-open')?.addEventListener('click', openT);
$('#term-close')?.addEventListener('click', closeT);

MODAL?.addEventListener('mousedown', e => { if (e.target === MODAL) closeT(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && MODAL?.classList.contains('open')) closeT();
});

OUT?.addEventListener('click', () => {
  if (!getSelection().toString()) INP?.focus();
});

document.querySelector('.twin')?.addEventListener('click', () => {
  if (!getSelection().toString()) INP?.focus();
});

INP?.addEventListener('keydown', e => {
  switch (e.key) {
    case 'Enter':
      e.preventDefault();
      if (!INP.disabled) { const v = INP.value; submit(v); }
      break;
    case 'Tab':
      e.preventDefault();
      if (_authPassed && !INP.disabled) complete();
      break;
    case 'ArrowUp':
      e.preventDefault();
      if (S.hi > 0) INP.value = S.hist[--S.hi];
      break;
    case 'ArrowDown':
      e.preventDefault();
      S.hi = Math.min(S.hi + 1, S.hist.length);
      INP.value = S.hist[S.hi] || '';
      break;
    default:
      if (e.ctrlKey) {
        if (e.key.toLowerCase() === 'l') { e.preventDefault(); OUT.replaceChildren(); }
        if (e.key.toLowerCase() === 'c') {
          e.preventDefault();
          print(`<span class="mu">${escH(promptText())}</span> ${escH(INP.value)}<span class="bad">^C</span>`);
          INP.value = '';
        }
        if (e.key.toLowerCase() === 'd') {
          e.preventDefault();
          if (!INP.value && _authPassed) closeT();
        }
      }
  }
});

/* ── expose API ───────────────────────────────────── */
window.Terminal = { register: def, state: S, print, execLine, FS, resolvePath, submit };

})();