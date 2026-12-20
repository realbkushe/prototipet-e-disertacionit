set -euo pipefail
export CORE_PEER_TLS_ENABLED=true
export FABRIC_CFG_PATH=/etc/hyperledger/fabric
orgs=(medical pharmacy depot central)
channel=prescriptionchannel
orderer=(-o orderer1.rx:7050 --tls --cafile /work/runtime/orderer/node1/tls/ca.crt)
asOrg(){
 export CORE_PEER_LOCALMSPID="${1^}MSP"
 export CORE_PEER_ADDRESS="peer.$1.rx:7051"
 export CORE_PEER_TLS_ROOTCERT_FILE="/work/runtime/$1/peer/tls/ca.crt"
 export CORE_PEER_MSPCONFIGPATH="/work/runtime/$1/users/orgadmin/msp"
}
retry(){
 for i in {1..20}; do if "$@"; then return 0; fi; sleep 3; done
 return 1
}
