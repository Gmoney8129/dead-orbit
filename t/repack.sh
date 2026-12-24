set -e
R=/opt/DeadOrbit-Experimental/resources; npm i --prefix /tmp/asar @electron/asar@3 >/dev/null 2>&1; A=/tmp/asar/node_modules/.bin/asar
$A extract $R/app.asar /tmp/app; cp /tmp/app/main.js /tmp/main-base.js
[ -n "$(ls patch)" ] && cp -r patch/. /tmp/app/
cat t/hook.js >> /tmp/app/main.js; rm -rf $R/app.asar $R/app.asar.unpacked; $A pack /tmp/app $R/app.asar; ls -la $R/app.asar
