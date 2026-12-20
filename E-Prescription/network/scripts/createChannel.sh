source scripts/common.sh
if [[ ! -s runtime/genesis.block ]]; then
 FABRIC_CFG_PATH=/work/config configtxgen -profile Prescription -channelID "$channel" -outputBlock runtime/genesis.block
fi
for i in 1 2 3; do
 tls=runtime/orderer/users/osnadmin/tls
 opts=(-o "orderer$i.rx:7053" --ca-file "$tls/ca.crt" --client-cert "$tls/server.crt" --client-key "$tls/server.key")
 if ! osnadmin channel list "${opts[@]}" | grep -q "$channel"; then
 retry osnadmin channel join --channelID "$channel" --config-block runtime/genesis.block "${opts[@]}"
 fi
done
