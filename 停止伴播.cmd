@echo off
node -e "fetch('http://127.0.0.1:32178/shutdown',{method:'POST',headers:{'Content-Type':'application/json','X-Banbo':'local'},body:'{}'}).catch(()=>{})"
