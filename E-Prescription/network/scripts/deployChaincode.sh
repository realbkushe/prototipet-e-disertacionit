source scripts/common.sh
mkdir -p /tmp/eprescription
cp -r /source/{index.js,package.json,package-lock.json,contracts,ledger,utils,validation} /tmp/eprescription/
asOrg medical
if [[ ! -s runtime/eprescription.tar.gz ]]; then
peer lifecycle chaincode package runtime/eprescription.tar.gz --path /tmp/eprescription --lang node --label eprescription_1
fi
package=$(peer lifecycle chaincode calculatepackageid runtime/eprescription.tar.gz)
params=(--channelID "$channel" --name eprescription --version 1.0 --sequence 1 --signature-policy "$(cat policies/endorsement-policy.txt)" --collections-config policies/collections_config.json)
peers=()
for org in "${orgs[@]}"; do
 asOrg "$org"
 if ! peer lifecycle chaincode queryinstalled | grep -Fq "$package"; then
 peer lifecycle chaincode install runtime/eprescription.tar.gz
 fi
 if ! peer lifecycle chaincode queryapproved -C "$channel" -n eprescription | grep -Fq "$package"; then
 retry peer lifecycle chaincode approveformyorg "${orderer[@]}" "${params[@]}" --package-id "$package"
 fi
 peers+=(--peerAddresses "$CORE_PEER_ADDRESS" --tlsRootCertFiles "$CORE_PEER_TLS_ROOTCERT_FILE")
done
if ! peer lifecycle chaincode querycommitted -C "$channel" -n eprescription; then
 retry peer lifecycle chaincode commit "${orderer[@]}" "${params[@]}" "${peers[@]}"
fi
peer lifecycle chaincode querycommitted -C "$channel" -n eprescription
touch runtime/contract.ready
