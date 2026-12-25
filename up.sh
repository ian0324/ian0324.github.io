set -e
mkdir -p ~/up; cd ~/up; R=https://raw.githubusercontent.com/ian0324/ian0324.github.io/$1; shift
for f in "$@"; do curl -sfO $R/$f; done
mv "$@" ~/pos/static/; cd ~/pos/static; sha256sum "$@" | cut -c1-16,65-
