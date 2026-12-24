"""Build site/program/index.html from program.src.html, sharing the admin page's styles."""
import sys
a = open(sys.argv[1], encoding="utf-8").read()
css = a[a.index("<style>") + 7:a.index("</style>")].strip()
src = open(sys.argv[2], encoding="utf-8").read()
open(sys.argv[3], "w", encoding="utf-8").write(src.replace("/*ADMIN_CSS*/", css))
print("ok")
