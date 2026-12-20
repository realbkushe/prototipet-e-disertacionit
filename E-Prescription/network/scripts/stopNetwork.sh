set -euo pipefail
cd "$(dirname "$0")/.."
export BOOTSTRAP=$(cat runtime/bootstrap)
docker compose -p prescription -f compose/compose-ca.yaml -f compose/compose-orderers.yaml -f compose/compose-peers.yaml down
