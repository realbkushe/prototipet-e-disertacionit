pragma solidity ^0.8.24;
import "./ProductTraceability.sol";
import "./BatchRegistry.sol";
import "./HiveDataLedger.sol";
contract TraceabilityInspector {
    ProductTraceability public immutable products;
    BatchRegistry public immutable batches;
    HiveDataLedger public immutable records;
    constructor(address p, address b, address r) {
        products = ProductTraceability(p);
        batches = BatchRegistry(b);
        records = HiveDataLedger(r);
    }
    function inspect(
        bytes32 productId
    )
        external
        view
        returns (bool valid, bytes32 calculatedRoot, uint256 recordCount, uint256 correctedCount)
    {
        Product memory p = products.getPublicTrace(productId);
        Batch memory b = batches.getBatch(p.batchId);
        recordCount = b.recordIds.length;
        valid =
            b.closed &&
            recordCount > 0 &&
            keccak256(bytes(p.publicDataRef)) == p.publicDataHash;
        for (uint256 i = 0; i < recordCount; ++i) {
            ProductionRecord memory r = records.getRecord(b.recordIds[i]);
            if (r.status != RecordStatus.Accepted) valid = false;
            if (r.correctedBy != bytes32(0)) correctedCount++;
            calculatedRoot = keccak256(
                abi.encodePacked(calculatedRoot, r.recordId, r.payloadHash)
            );
        }
        valid = valid && calculatedRoot == b.traceRoot && calculatedRoot == p.traceRoot;
    }
}
