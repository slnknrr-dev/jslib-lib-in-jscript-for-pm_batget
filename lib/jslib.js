// jslib: the common part of the banix commands written in JScript.
// A package script defines PKG and VERSION and calls jsMain(command, { name: function (args) { ... return code; } }).
// Text is handled as bytes: every byte is one character (code page 1252 mapping, which is one to one).
// Output goes to the file named by JSLIB_OUT, which the .cmd wrapper prints with type.

var JSLIB_VERSION = "0.2.1";
var PKG = PKG || "jslib", VERSION = VERSION || JSLIB_VERSION;
var sh = new ActiveXObject("WScript.Shell");
var fso = new ActiveXObject("Scripting.FileSystemObject");
var PROG = "jslib";
var outBuf = [];
var BYTES = "windows-1252";

// ---------- process ----------
function env(n) { var v = sh.ExpandEnvironmentStrings("%" + n + "%"); return v == "%" + n + "%" ? "" : v; }
function say(s) {
  try { WScript.StdErr.WriteLine(s); return; } catch (e) {}
  for (var i = 0; i < s.length; i++) { try { WScript.StdErr.Write(s.charAt(i)); } catch (e) { WScript.StdErr.Write("?"); } }
  WScript.StdErr.WriteLine("");
}
function warn(msg) { say(PROG + ": " + msg); }
function Quit(code) { throw { quit: code }; }
function usageError(msg, code) { warn(msg); say("Try '" + PROG + " --help' for more information."); Quit(code == null ? 1 : code); }
function flush() {
  var s = outBuf.join(""); outBuf = [];
  var path = env("JSLIB_OUT");
  if (path) { writeBytes(path, s, true); return; }
  try { WScript.StdOut.Write(s); } catch (e) { for (var i = 0; i < s.length; i++) { try { WScript.StdOut.Write(s.charAt(i)); } catch (x) { WScript.StdOut.Write("?"); } } }
}
function out(s) { outBuf.push(s); if (outBuf.length > 4096) flush(); }

// ---------- bytes ----------
function writeBytes(path, s, append) {
  if (append && fso.FileExists(path)) s = readBytes(path) + s;
  var st = new ActiveXObject("ADODB.Stream");
  st.Type = 2; st.Charset = BYTES; st.Open(); st.WriteText(s); st.SaveToFile(path, 2); st.Close();
}
function readBytes(path) {
  var st = new ActiveXObject("ADODB.Stream");
  st.Type = 1; st.Open(); st.LoadFromFile(path);
  var s = "";
  if (st.Size > 0) { st.Position = 0; st.Type = 2; st.Charset = BYTES; s = st.ReadText(); }
  st.Close(); return s;
}
function recode(s, from, to) {
  if (from == to || !/[^\x00-\x7f]/.test(s)) return s;
  var st = new ActiveXObject("ADODB.Stream");
  st.Type = 2; st.Charset = from; st.Open(); st.WriteText(s);
  st.Position = 0; st.Type = 2; st.Charset = to;
  var skip = /^(utf-8|unicode)$/i.test(from) ? (from.toLowerCase() == "utf-8" ? 3 : 2) : 0;
  if (skip) { st.Position = 0; st.Type = 1; st.Position = skip; var b = st.Read(); st.Close(); return binToBytes(b); }
  var r = st.ReadText(); st.Close(); return r;
}
function binToBytes(b) {
  if (b == null) return "";
  var st = new ActiveXObject("ADODB.Stream");
  st.Type = 1; st.Open(); st.Write(b); st.Position = 0; st.Type = 2; st.Charset = BYTES;
  var r = st.ReadText(); st.Close(); return r;
}
// byte <-> character: code page 1252, whose undefined bytes map to the same code points
var W1252 = [0x20AC, 0x81, 0x201A, 0x192, 0x201E, 0x2026, 0x2020, 0x2021, 0x2C6, 0x2030, 0x160, 0x2039, 0x152, 0x8D, 0x17D, 0x8F,
  0x90, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x2DC, 0x2122, 0x161, 0x203A, 0x153, 0x9D, 0x17E, 0x178];
var C2B = null;
function charOf(b) { return String.fromCharCode(b >= 0x80 && b < 0xA0 ? W1252[b - 0x80] : b); }
function byteOf(c) {
  var k = c.charCodeAt(0);
  if (k < 0x80 || (k >= 0xA0 && k < 0x100)) return k;
  if (!C2B) { C2B = {}; for (var i = 0; i < 32; i++) C2B[W1252[i]] = 0x80 + i; }
  return C2B[k] != null ? C2B[k] : 0x3F;
}
var ARGSET = "";
function argset() {
  if (!ARGSET) ARGSET = env("BANIX_CHARSET") || env("TEXTUTILS_CHARSET") || "utf-8";
  return ARGSET;
}
// text typed by the user (patterns, replacements, sets) as bytes of the chosen charset
function argBytes(s) { return /[^\x00-\x7f]/.test(s) ? recode(s, argset(), BYTES) : s; }
function nameBytes(s) { return /[^\x00-\x7f]/.test(s) ? recode(s, consoleCharset(), BYTES) : s; }
function acpName() {
  var acp = "1252";
  try { acp = sh.RegRead("HKLM\\SYSTEM\\CurrentControlSet\\Control\\Nls\\CodePage\\ACP"); } catch (e) {}
  return acp == "65001" ? "utf-8" : "windows-" + acp;
}
var stdinUsed = false;
function readStdin() {
  if (stdinUsed) return "";
  stdinUsed = true;
  var t = "";
  try { if (!WScript.StdIn.AtEndOfStream) t = WScript.StdIn.ReadAll(); } catch (e) { t = ""; }
  return recode(t, acpName(), BYTES);
}
// read a named input; null when it fails (the message is printed)
function readInput(name, quiet) {
  if (name == "-") return readStdin();
  if (fso.FolderExists(name)) { if (!quiet) warn(name + ": Is a directory"); return null; }
  if (!fso.FileExists(name)) { if (!quiet) warn(name + ": No such file or directory"); return null; }
  try { return readBytes(name); } catch (e) { if (!quiet) warn(name + ": Permission denied"); return null; }
}
// lines with their ends; the last line may have none
function splitLines(s) {
  var r = [], i = 0, n = s.length;
  while (i < n) {
    var j = s.indexOf("\n", i);
    if (j < 0) { r.push([s.substring(i), ""]); break; }
    if (j > i && s.charAt(j - 1) == "\r") r.push([s.substring(i, j - 1), "\r\n"]); else r.push([s.substring(i, j), "\n"]);
    i = j + 1;
  }
  return r;
}
function eolOf(lines) { for (var i = 0; i < lines.length; i++) if (lines[i][1]) return lines[i][1]; return "\r\n"; }
function endOf(line, lines) { return line[1] || eolOf(lines); }

// ---------- command line ----------
function rawCommandLine() {
  var e = null;
  try {
    e = sh.Exec("%ComSpec% /d /c pause");
    var svc = GetObject("winmgmts:");
    var c = svc.Get("Win32_Process.Handle='" + e.ProcessID + "'");
    var me = svc.Get("Win32_Process.Handle='" + c.ParentProcessId + "'");
    var cl = me.CommandLine;
    e.StdIn.Close();
    return cl || "";
  } catch (x) { try { if (e) e.StdIn.Close(); } catch (y) {} return ""; }
}
function splitCommandLine(s) {
  var r = [], cur = "", has = false, inQ = false, i = 0, n = s.length;
  while (i < n) {
    var c = s.charAt(i);
    if (c == "\\") {
      var bs = 0; while (s.charAt(i) == "\\") { bs++; i++; }
      if (s.charAt(i) == "\"") { for (var k = 0; k < Math.floor(bs / 2); k++) cur += "\\"; if (bs % 2) { cur += "\""; i++; } }
      else for (var k = 0; k < bs; k++) cur += "\\";
      has = true;
    } else if (c == "\"") {
      if (inQ && s.charAt(i + 1) == "\"") { cur += "\""; i += 2; } else { inQ = !inQ; i++; }
      has = true;
    } else if ((c == " " || c == "\t") && !inQ) {
      if (has) r.push(cur); cur = ""; has = false; i++;
    } else { cur += c; has = true; i++; }
  }
  if (has) r.push(cur);
  return r;
}
function scriptArgs() {
  var r = [], i;
  if (WScript.Arguments.length > 0) {
    var l = splitCommandLine(rawCommandLine()), k = -1;
    for (i = 1; i < l.length; i++) if (l[i].charAt(0) != "/") { k = i; break; }
    if (k > 0) {
      var p = l[k].replace(/\//g, "\\").toLowerCase(), nm = WScript.ScriptName.toLowerCase();
      if (p == nm || p.substr(p.length - nm.length - 1) == "\\" + nm) {
        for (i = k + 1; i < l.length; i++) if (l[i].substr(0, 2) != "//") r.push(l[i]);
        return r;
      }
    }
  }
  for (i = 0; i < WScript.Arguments.length; i++) r.push(WScript.Arguments(i));
  return r;
}

// options: spec = { short: "ab:c", long: { name: [key, takesValue] }, num: true (accept -NUM) }
function getopt(args, spec) {
  var o = [], rest = [], i, permute = !spec.inOrder;
  for (i = 0; i < args.length; i++) {
    var a = args[i];
    if (a == "--") { for (i++; i < args.length; i++) rest.push(args[i]); break; }
    if (a.substr(0, 2) == "--") {
      var eq = a.indexOf("="), nm = eq < 0 ? a.substr(2) : a.substring(2, eq), v = eq < 0 ? null : a.substr(eq + 1), hit = null, cnt = 0;
      for (var k in spec.long) {
        if (k == nm) { hit = k; cnt = 1; break; }
        if (k.substr(0, nm.length) == nm) { hit = k; cnt++; }
      }
      if (cnt == 0) usageError("unrecognized option '" + (eq < 0 ? a : a.substr(0, eq)) + "'", spec.code);
      if (cnt > 1) usageError("option '" + a + "' is ambiguous", spec.code);
      var d = spec.long[hit];
      if (d[1] == 1) { if (v == null) { if (i + 1 >= args.length) usageError("option '--" + hit + "' requires an argument", spec.code); v = args[++i]; } }
      else if (d[1] == 2) { }
      else if (v != null) usageError("option '--" + hit + "' doesn't allow an argument", spec.code);
      o.push([d[0], v]);
    } else if (a.charAt(0) == "-" && a.length > 1) {
      if (spec.num && /^-[0-9]+$/.test(a)) { o.push(["NUM", a.substr(1)]); continue; }
      for (var j = 1; j < a.length; j++) {
        var c = a.charAt(j), p = spec.short.indexOf(c);
        if (p < 0 || c == ":") usageError("invalid option -- '" + c + "'", spec.code);
        if (spec.short.charAt(p + 1) == ":" && spec.short.charAt(p + 2) == ":") { o.push([c, a.substr(j + 1)]); break; }
        if (spec.short.charAt(p + 1) == ":") {
          var v2 = a.substr(j + 1);
          if (v2 == "") { if (i + 1 >= args.length) usageError("option requires an argument -- '" + c + "'", spec.code); v2 = args[++i]; }
          o.push([c, v2]); break;
        }
        o.push([c, null]);
      }
    } else if (permute) rest.push(a);
    else { for (; i < args.length; i++) rest.push(args[i]); break; }
  }
  return { o: o, rest: rest };
}
function num(v, what) {
  if (!/^[0-9]+$/.test(v)) usageError("invalid " + what + ": '" + v + "'");
  return parseInt(v, 10);
}
function printHelp(lines) { for (var i = 0; i < lines.length; i++) out(lines[i] + "\r\n"); Quit(0); }
function printVersion() { out(PROG + " (banix " + PKG + ") " + VERSION + "\r\n"); Quit(0); }

// ---------- regular expressions ----------
var CLASSES = {
  alpha: "A-Za-z", digit: "0-9", alnum: "0-9A-Za-z", upper: "A-Z", lower: "a-z", space: " \\t\\n\\r\\f\\v", blank: " \\t",
  punct: "!-\\/:-@\\[-`{-~", print: "\\x20-\\x7e", graph: "\\x21-\\x7e", cntrl: "\\x00-\\x1f\\x7f", xdigit: "0-9A-Fa-f"
};
var FOLD = false;
function foldChar(c) { return FOLD && /[A-Za-z]/.test(c) ? "[" + c.toLowerCase() + c.toUpperCase() + "]" : c; }
// POSIX bracket expression at s[i] == "[" -> [jsClass, nextIndex]
function bracket(s, i) {
  var j = i + 1, r = "[", first = true;
  if (s.charAt(j) == "^") { r += "^"; j++; }
  while (j < s.length) {
    var c = s.charAt(j);
    if (c == "]" && !first) return [r + "]", j + 1];
    first = false;
    if (c == "[" && (s.charAt(j + 1) == ":" || s.charAt(j + 1) == "=" || s.charAt(j + 1) == ".")) {
      var t = s.charAt(j + 1), e = s.indexOf(t + "]", j + 2);
      if (e > 0) {
        var nm = s.substring(j + 2, e);
        if (t == ":") { if (CLASSES[nm] == null) throw "invalid character class"; r += FOLD && (nm == "upper" || nm == "lower") ? CLASSES.alpha : CLASSES[nm]; }
        else r += nm.replace(/[\\\]\[\^\-]/g, "\\$&");
        j = e + 2; continue;
      }
    }
    if (FOLD && s.charAt(j + 1) == "-" && s.charAt(j + 2) != "]" && j + 2 < s.length) {
      var lo = c, hi = s.charAt(j + 2);
      r += (lo == "\\" || lo == "]" ? "\\" : "") + lo + "-" + (hi == "\\" || hi == "]" ? "\\" : "") + hi;
      if (/[a-z]/.test(lo) && /[a-z]/.test(hi)) r += lo.toUpperCase() + "-" + hi.toUpperCase();
      if (/[A-Z]/.test(lo) && /[A-Z]/.test(hi)) r += lo.toLowerCase() + "-" + hi.toLowerCase();
      j += 3; continue;
    }
    if (c == "\\" || c == "]" || c == "[" || c == "^") r += "\\" + c;
    else if (FOLD && /[A-Za-z]/.test(c)) r += c.toLowerCase() + c.toUpperCase();
    else r += c;
    j++;
  }
  throw "unmatched [";
}
// POSIX basic or extended regular expression -> JavaScript source
function posixToJs(s, ere) {
  var r = "", i = 0, n = s.length, atStart = true;
  while (i < n) {
    var c = s.charAt(i);
    if (c == "[") { var b = bracket(s, i); r += b[0]; i = b[1]; atStart = false; continue; }
    if (c == "\\") {
      var d = s.charAt(i + 1); i += 2;
      if (d == "") throw "trailing backslash";
      if (!ere && (d == "(" || d == ")" || d == "{" || d == "}" || d == "|" || d == "+" || d == "?")) { r += d; atStart = d == "(" || d == "|"; continue; }
      if (d == "<" || d == ">") { r += "\\b"; continue; }
      if (d == "`") { r += "^"; continue; }
      if (d == "'") { r += "$"; continue; }
      if (/[1-9wWsSbB]/.test(d)) { r += "\\" + d; atStart = false; continue; }
      if (d == "n") { r += "\\n"; continue; }
      if (d == "t") { r += "\\t"; continue; }
      r += /[A-Za-z0-9]/.test(d) ? foldChar(d) : "\\" + d; atStart = false; continue;
    }
    if (c == "*" && atStart) { r += "\\*"; i++; atStart = false; continue; }
    if (!ere && (c == "(" || c == ")" || c == "{" || c == "}" || c == "|" || c == "+" || c == "?")) { r += "\\" + c; i++; atStart = false; continue; }
    if (c == "^") { if (ere || atStart) r += "^"; else r += "\\^"; i++; continue; }
    if (c == "$") { if (ere || i == n - 1 || (!ere && s.substr(i + 1, 2) == "\\)") || (!ere && s.substr(i + 1, 2) == "\\|")) r += "$"; else r += "\\$"; i++; atStart = false; continue; }
    if (c == "/") { r += "\\/"; i++; atStart = false; continue; }
    if (ere && c == "{" && !/^\{[0-9]+(,[0-9]*)?\}/.test(s.substr(i))) { r += "\\{"; i++; continue; }
    r += foldChar(c); i++;
    atStart = ere && (c == "(" || c == "|");
  }
  return r;
}
function escapeRe(s) { var r = "", c; for (var i = 0; i < s.length; i++) { c = s.charAt(i); r += /[\\^$.*+?()[\]{}|\/]/.test(c) ? "\\" + c : foldChar(c); } return r; }
function compile(src, flags, who) {
  try { return new RegExp(src, flags); } catch (e) { warn("invalid regular expression"); Quit(2); }
}


function padL(v, w) { var s = "" + v; while (s.length < w) s = " " + s; return s; }
function padR(v, w) { var s = "" + v; while (s.length < w) s += " "; return s; }
function pad0(v, w) { var s = "" + v; while (s.length < w) s = "0" + s; return s; }
function trim(s) { return s.replace(/^\s+|\s+$/g, ""); }
function has(list, x) { for (var i = 0; i < list.length; i++) if (list[i] == x) return true; return false; }

// ---------- system ----------
var OEMCS = "", CONCS = "";
function oemCharset() {
  if (!OEMCS) { var cp = "437"; try { cp = sh.RegRead("HKLM\\SYSTEM\\CurrentControlSet\\Control\\Nls\\CodePage\\OEMCP"); } catch (e) {} OEMCS = cp == "65001" ? "utf-8" : "cp" + cp; }
  return OEMCS;
}
// names Windows gives (files, processes, services) are written in the code page of the console
function consoleCharset() {
  if (CONCS) return CONCS;
  CONCS = env("BANIX_NAMES_CHARSET");
  if (!CONCS) {
    // Exec, unlike Run, starts chcp in this console, so it reports the code page the user set (chcp 65001, 866, ...)
    var t = "", m;
    try { var ex = sh.Exec("%ComSpec% /d /c chcp"); ex.StdIn.Close(); t = ex.StdOut.ReadAll(); } catch (e) {}
    m = /([0-9]+)\s*$/.exec(trim(t));
    CONCS = m ? (m[1] == "65001" ? "utf-8" : "cp" + m[1]) : oemCharset();
  }
  return CONCS;
}
function tempPath(ext) { return fso.GetSpecialFolder(2).Path + "\\" + PKG + "." + fso.GetTempName() + (ext || ".tmp"); }
// run a command line through cmd; out and err are text decoded with charset (the OEM code page by default)
function capture(cmd, charset) {
  var o = tempPath(".out"), e = tempPath(".err");
  var code = sh.Run("%ComSpec% /d /c \"" + cmd + " >\"" + o + "\" 2>\"" + e + "\"\"", 0, true);
  var r = { code: code, out: readText(o, charset || oemCharset()), err: readText(e, charset || oemCharset()) };
  try { fso.DeleteFile(o, true); } catch (x) {} try { fso.DeleteFile(e, true); } catch (x) {}
  return r;
}
function readText(path, charset) {
  if (!fso.FileExists(path) || fso.GetFile(path).Size == 0) return "";
  var st = new ActiveXObject("ADODB.Stream");
  st.Type = 2; st.Charset = charset; st.Open(); st.LoadFromFile(path);
  var s = st.ReadText(); st.Close(); return s;
}
function run(cmd) { return sh.Run("%ComSpec% /d /c \"" + cmd + "\"", 0, true); }
var WMI = null;
function wmi() { if (!WMI) WMI = GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\.\\root\\cimv2"); return WMI; }
function wmiQuery(q, ns) {
  var svc = ns ? GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\.\\" + ns) : wmi(), r = [];
  for (var e = new Enumerator(svc.ExecQuery(q)); !e.atEnd(); e.moveNext()) r.push(e.item());
  return r;
}
function wmiDate(s) {
  var m = /^([0-9]{4})([0-9]{2})([0-9]{2})([0-9]{2})([0-9]{2})([0-9]{2})(?:\.[0-9]+)?([+-][0-9]+)?/.exec(s || "");
  if (!m) return null;
  var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - (m[7] ? parseInt(m[7], 10) : 0) * 60000;
  return new Date(ms);
}
function isAdmin() { return run("\"%SystemRoot%\\System32\\net.exe\" session >NUL 2>NUL") == 0; }

// ---------- formats ----------
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var DAYS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function tzOffset(d, colon) { var o = -d.getTimezoneOffset(), sg = o < 0 ? "-" : "+"; o = Math.abs(o); return sg + pad0(Math.floor(o / 60), 2) + (colon ? ":" : "") + pad0(o % 60, 2); }
// strftime subset; utc=true formats in UTC
function strftime(fmt, d, utc, nanos) {
  var Y = utc ? d.getUTCFullYear() : d.getFullYear(), M = utc ? d.getUTCMonth() : d.getMonth(), D = utc ? d.getUTCDate() : d.getDate(),
      h = utc ? d.getUTCHours() : d.getHours(), mi = utc ? d.getUTCMinutes() : d.getMinutes(), se = utc ? d.getUTCSeconds() : d.getSeconds(),
      wd = utc ? d.getUTCDay() : d.getDay();
  var start = utc ? Date.UTC(Y, 0, 1) : new Date(Y, 0, 1).getTime(), yday = Math.floor(((utc ? Date.UTC(Y, M, D) : new Date(Y, M, D).getTime()) - start) / 86400000) + 1;
  return fmt.replace(/%([-_0^#]?)(:z|[a-zA-Z%+])/g, function (all, flag, c) {
    var v;
    switch (c) {
      case "%": return "%"; case "n": return "\n"; case "t": return "\t";
      case "Y": v = "" + Y; break; case "C": v = pad0(Math.floor(Y / 100), 2); break; case "y": v = pad0(Y % 100, 2); break;
      case "m": v = pad0(M + 1, 2); break; case "d": v = pad0(D, 2); break; case "e": v = padL(D, 2); break;
      case "H": v = pad0(h, 2); break; case "k": v = padL(h, 2); break; case "I": v = pad0(h % 12 || 12, 2); break; case "l": v = padL(h % 12 || 12, 2); break;
      case "M": v = pad0(mi, 2); break; case "S": v = pad0(se, 2); break; case "p": v = h < 12 ? "AM" : "PM"; break; case "P": v = h < 12 ? "am" : "pm"; break;
      case "a": v = DAYS[wd]; break; case "A": v = DAYS_FULL[wd]; break; case "b": case "h": v = MONTHS[M]; break; case "B": v = MONTHS_FULL[M]; break;
      case "u": v = "" + (wd || 7); break; case "w": v = "" + wd; break; case "j": v = pad0(yday, 3); break;
      case "s": v = "" + Math.floor(d.getTime() / 1000); break; case "N": v = pad0(nanos != null ? nanos : (d.getTime() % 1000) * 1000000, 9); break;
      case "z": v = utc ? "+0000" : tzOffset(d, false); break; case ":z": v = utc ? "+00:00" : tzOffset(d, true); break;
      case "Z": v = utc ? "UTC" : "UTC" + tzOffset(d, true).replace(/:00$/, ""); break;
      case "D": return strftime("%m/%d/%y", d, utc); case "F": return strftime("%Y-%m-%d", d, utc); case "T": return strftime("%H:%M:%S", d, utc);
      case "R": return strftime("%H:%M", d, utc); case "r": return strftime("%I:%M:%S %p", d, utc); case "c": return strftime("%a %b %e %H:%M:%S %Y", d, utc);
      case "x": return strftime("%m/%d/%y", d, utc); case "X": return strftime("%H:%M:%S", d, utc); case "+": return strftime("%a %b %e %H:%M:%S %Z %Y", d, utc);
      case "U": v = pad0(Math.floor((yday + 6 - wd) / 7), 2); break;
      case "V": { var t = new Date(utc ? Date.UTC(Y, M, D) : Date.UTC(Y, M, D)); var dn = (wd + 6) % 7; t.setUTCDate(t.getUTCDate() - dn + 3); var fy = t.getUTCFullYear(); var w1 = new Date(Date.UTC(fy, 0, 4)); v = pad0(1 + Math.round(((t - w1) / 86400000 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7), 2); break; }
      default: return all;
    }
    if (flag == "-") v = v.replace(/^[0 ]+(?=.)/, ""); else if (flag == "_") v = v.replace(/^0+(?=.)/, function (z) { return z.replace(/0/g, " "); });
    else if (flag == "^") v = v.toUpperCase();
    return v;
  });
}
// 1536 -> "1.5K" (powers of 1024, one decimal below 10, like GNU -h)
function human(n, si) {
  var base = si ? 1000 : 1024, units = ["", "K", "M", "G", "T", "P", "E"], i = 0;
  while (n >= base && i < units.length - 1) { n /= base; i++; }
  if (i == 0) return "" + n;
  if (n < 10) { var t = Math.ceil(n * 10) / 10; if (t >= 10) return Math.ceil(n) + units[i]; return t.toFixed(1) + units[i]; }
  return Math.ceil(n) + units[i];
}
// shell glob (* ? [...]) -> RegExp of a whole name
function globRe(pat, icase) {
  var r = "^", i = 0;
  while (i < pat.length) {
    var c = pat.charAt(i);
    if (c == "*") r += ".*"; else if (c == "?") r += ".";
    else if (c == "[") { var j = pat.indexOf("]", i + 2); if (j > 0) { var cls = pat.substring(i + 1, j); r += "[" + (cls.charAt(0) == "!" ? "^" + cls.substr(1) : cls).replace(/\\/g, "\\\\") + "]"; i = j + 1; continue; } r += "\\["; }
    else if (c == "\\" && i + 1 < pat.length) { i++; r += escapeRe(pat.charAt(i)); }
    else r += /[\\^$.+()|{}\/]/.test(c) ? "\\" + c : c;
    i++;
  }
  return new RegExp(r + "$", icase ? "i" : "");
}
// path as the user wrote it, joined with the separator the user used
function joinPath(a, b) { if (a == "" || a == ".") return a == "." ? "." + (a.indexOf("/") >= 0 ? "/" : "\\") + b : b; return a + (/[\\\/]$/.test(a) ? "" : (a.indexOf("/") >= 0 && a.indexOf("\\") < 0 ? "/" : "\\")) + b; }
function baseName(p) { p = p.replace(/[\\\/]+$/, ""); var i = Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/")); return i < 0 ? p : p.substr(i + 1); }
function isDir(p) { return fso.FolderExists(p); }
function exists(p) { return fso.FileExists(p) || fso.FolderExists(p); }

// ---------- main ----------
// commands: { name: function (args) -> exit code }; error code for internal errors: errCode (default 1)
function jsMain(cmd, commands, errCode) {
  PROG = cmd;
  var code = 0;
  try {
    var args = scriptArgs();
    if (!commands[cmd]) { warn("unknown command"); code = 2; }
    else code = commands[cmd](args) || 0;
  } catch (e) {
    if (e && e.quit != null) code = e.quit;
    else { warn("internal error: " + (e && (e.message || e.description) || e)); code = errCode || 1; }
  }
  try { flush(); } catch (e) { warn("write error"); if (!code) code = 1; }
  WScript.Quit(code);
}
