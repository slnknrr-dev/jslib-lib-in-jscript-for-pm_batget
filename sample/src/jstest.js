// jstest: a sample package that exercises jslib and its build.
var PKG = "jstest", VERSION = "0.1.0";

function demo(args) {
  var g = getopt(args, { short: "ab:n", long: { "alpha": ["a", 0], "beta": ["b", 1], "help": ["help", 0], "version": ["version", 0] } });
  for (var i = 0; i < g.o.length; i++) {
    if (g.o[i][0] == "help") printHelp(["Usage: jsdemo [-a] [-b VALUE] [-n] [ARG]..."]);
    if (g.o[i][0] == "version") printVersion();
    out("option " + g.o[i][0] + "=" + (g.o[i][1] == null ? "" : argBytes(g.o[i][1])) + "\r\n");
  }
  for (var j = 0; j < g.rest.length; j++) out("arg [" + argBytes(g.rest[j]) + "]\r\n");
  out("bre " + posixToJs("a\\(b\\)*c$", false) + "\r\n");
  out("ere " + posixToJs("^(x|y){2}[[:digit:]]+", true) + "\r\n");
  out("human " + human(999) + " " + human(1536) + " " + human(3355443) + " " + human(10 * 1073741824) + "\r\n");
  out("date " + strftime("%Y-%m-%d %H:%M:%S %j %a %b %-d %e|", new Date(2026, 0, 5, 7, 8, 9)) + "\r\n");
  out("glob " + globRe("*.T?t", true).test("a.txt") + " " + globRe("[!a]*").test("abc") + " " + globRe("x[0-9].log").test("x7.log") + "\r\n");
  var c = capture("echo hello");
  out("capture " + c.code + " " + trim(c.out) + "\r\n");
  out("wmi " + wmiQuery("SELECT Caption FROM Win32_OperatingSystem").length + "\r\n");
  var u = readInput("utf8.txt");
  out("bytes " + u.length + " " + byteOf(u.charAt(0)) + " " + byteOf(u.charAt(1)) + "\r\n");
  out(u);
  return 0;
}

function main(cmd) { jsMain(cmd, { jsdemo: demo }); }
