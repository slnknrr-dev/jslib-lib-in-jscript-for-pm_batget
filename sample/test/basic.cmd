@echo off
rem jslib through the sample command jsdemo: options, quotes, regular expressions, formats, system calls, bytes.
call "%TU%\jsdemo%X%" -an --beta=x one "two three" "q\"q" -b "" -- -z
echo rc %errorlevel%
call "%TU%\jsdemo%X%" --version
call "%TU%\jsdemo%X%" --bogus
echo rc %errorlevel%
call "%TU%\jsdemo%X%" -b
echo rc %errorlevel%
