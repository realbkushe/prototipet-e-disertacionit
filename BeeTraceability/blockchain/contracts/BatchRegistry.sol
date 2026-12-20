pragma solidity ^0.8.24;
import "./interfaces/IApiaryRegistry.sol";
import "./interfaces/IHiveDataLedger.sol";
import "./types/BatchTypes.sol";
contract BatchRegistry {
    IApiaryRegistry public immutable registry;
    IHiveDataLedger public immutable hiveDataLedger;
    mapping(bytes32 => Batch) private batches;
    mapping(bytes32 => mapping(bytes32 => bool)) private included;
    mapping(bytes32 => mapping(bytes32 => bool)) private members;
    event BatchCreated(bytes32 indexed batchId, address producer);
    event BatchClosed(bytes32 indexed batchId, bytes32 traceRoot, uint256 size);
    constructor(address reg, address ledger) {
        registry = IApiaryRegistry(reg);
        hiveDataLedger = IHiveDataLedger(ledger);
    }
    modifier onlyAuthorizedProducer() {
        require(registry.isAuthorizedProducer(msg.sender));
        _;
    }
    function createBatch(
        bytes32 batchId,
        bytes32[] calldata hiveIds
    ) external onlyAuthorizedProducer {
        Batch storage b = batches[batchId];
        require(batchId != 0 && b.batchId == 0 && hiveIds.length > 0);
        b.batchId = batchId;
        b.producer = msg.sender;
        for (uint i; i < hiveIds.length; i++) {
            bytes32 h = hiveIds[i];
            require(registry.hiveOwner(h) == msg.sender && !members[batchId][h]);
            members[batchId][h] = true;
            b.hiveIds.push(h);
        }
        emit BatchCreated(batchId, msg.sender);
    }
    function addRecordsToBatch(
        bytes32 batchId,
        bytes32[] calldata recordIds
    ) external onlyAuthorizedProducer {
        Batch storage b = batches[batchId];
        require(b.producer == msg.sender && !b.closed && recordIds.length > 0);
        for (uint i; i < recordIds.length; i++) {
            ProductionRecord memory r = hiveDataLedger.getRecord(recordIds[i]);
            require(
                members[batchId][r.hiveId] &&
                    !included[batchId][r.recordId] &&
                    r.status == RecordStatus.Accepted &&
                    r.correctedBy == 0
            );
            included[batchId][r.recordId] = true;
            b.recordIds.push(r.recordId);
        }
    }
    function replaceCorrectedRecord(bytes32 batchId, uint index) external onlyAuthorizedProducer {
        Batch storage b = batches[batchId];
        require(!b.closed && b.producer == msg.sender);
        bytes32 next = hiveDataLedger.getRecord(b.recordIds[index]).correctedBy;
        require(next != 0 && !included[batchId][next]);
        included[batchId][next] = true;
        b.recordIds[index] = next;
    }
    // KF-BT-06, KJF-BT-01, KJF-BT-04 dhe KJF-BT-05
    function closeBatch(bytes32 batchId) external onlyAuthorizedProducer {
        Batch storage b = batches[batchId];
        require(b.batchId != bytes32(0), "Seria nuk ekziston");
        require(!b.closed, "Seria eshte mbyllur");
        require(b.recordIds.length > 0, "Seri pa regjistrime");

        require(b.producer == msg.sender);
        bytes32 root;
        for (uint256 i = 0; i < b.recordIds.length; i++) {
            ProductionRecord memory r = hiveDataLedger.getRecord(b.recordIds[i]);
            require(r.status == RecordStatus.Accepted, "Regjistrim i papranuar");
            require(r.correctedBy == 0);
            root = keccak256(abi.encodePacked(root, r.recordId, r.payloadHash));
        }

        b.traceRoot = root;
        b.closed = true;
        b.closedAt = uint64(block.timestamp);
        emit BatchClosed(batchId, root, b.recordIds.length);
    }
    function getBatch(bytes32 id) external view returns (Batch memory) {
        require(batches[id].batchId != 0);
        return batches[id];
    }
    function isClosed(bytes32 id) external view returns (bool) {
        return batches[id].closed;
    }
    function traceRootOf(bytes32 id) external view returns (bytes32) {
        return batches[id].traceRoot;
    }
}
