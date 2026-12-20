set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p runtime
if [[ ! -s runtime/bootstrap ]]; then openssl rand -hex 32 >runtime/bootstrap; fi
export BOOTSTRAP=$(cat runtime/bootstrap)
compose=(docker compose -p prescription -f compose/compose-ca.yaml -f compose/compose-orderers.yaml -f compose/compose-peers.yaml)
"${compose[@]}" up -d ca.medical.rx ca.pharmacy.rx ca.depot.rx ca.central.rx ca.orderer.rx
if [[ ! -f runtime/identities.ready ]]; then
 "${compose[@]}" run --rm -e HOST_USER="$(id -u):$(id -g)" enrollment
fi
"${compose[@]}" up -d
if [[ ! -f runtime/channel.ready ]]; then
 "${compose[@]}" run --rm tools scripts/createChannel.sh
 "${compose[@]}" run --rm tools scripts/joinChannel.sh
fi
if [[ ! -f runtime/contract.ready ]]; then
 "${compose[@]}" run --rm tools scripts/deployChaincode.sh
fi
