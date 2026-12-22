#!/bin/sh
# Записує в js/version.js короткий хеш поточного коміту й комітить окремо («версія»).
# Запускати після коміту зі змінами коду.
set -e
cd "$(dirname "$0")/.."
h=$(git rev-parse --short HEAD)
printf "// Тимчасово, на час налагодження: коміт, з якого зібрано гру. Оновлює tools/stamp-version.sh.\nexport const BUILD = '%s';\n" "$h" > js/version.js
git add js/version.js
git commit -q -m "Версія: $h" "$@"
