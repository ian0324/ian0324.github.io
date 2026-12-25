set -e
mkdir -p ~/up; cd ~/up; R=https://raw.githubusercontent.com/ian0324/ian0324.github.io/$1
for f in index.html help.html partner.html partner.js sw.js manifest.json icon-back.svg app.js style.css patch.py; do curl -sfO $R/$f; done
cp ~/pos/pos_app.py ~/up/pos_app.bak; python3 patch.py; rm patch.py; mv *.html *.js *.json *.svg *.css ~/pos/static/
cd ~/pos/static; sha256sum index.html help.html partner.html partner.js sw.js manifest.json icon-back.svg app.js style.css ../pos_app.py | cut -c1-16,65-
