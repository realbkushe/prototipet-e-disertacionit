pragma solidity ^0.8.24;
import "./interfaces/IApiaryRegistry.sol";
import "./types/RecordTypes.sol";
contract HiveDataLedger {
    IApiaryRegistry public immutable registry;
    mapping(bytes32 => ProductionRecord) private records;
    mapping(bytes32 => bytes32[]) private hiveHistory;
    mapping(bytes32 => bytes32[]) private submissionsByHive;
    bytes32[] private submitted;
    event RecordSubmitted(bytes32 indexed recordId, bytes32 indexed hiveId, address submittedBy);
    event RecordAccepted(bytes32 indexed recordId, bytes32 indexed hiveId, address reviewedBy);
    event RecordRejected(
        bytes32 indexed recordId,
        bytes32 indexed hiveId,
        bytes32 reasonHash,
        address reviewedBy
    );
    constructor(address registryAddress) {
        registry = IApiaryRegistry(registryAddress);
    }
    modifier onlyProducer() {
        require(registry.isAuthorizedProducer(msg.sender), "Vetem prodhuesi");
        _;
    }
    function submitRecord(
        bytes32 hiveId,
        bytes32 sourceId,
        uint64 observedAt,
        bytes32 payloadHash,
        string calldata dataRef,
        bytes32 correctionOf
    ) external returns (bytes32 recordId) {
        require(
            registry.isAuthorizedSource(hiveId, sourceId, msg.sender),
            "Burim i paautorizuar"
        );
        require(
            observedAt > 0 &&
                observedAt <= block.timestamp &&
                payloadHash != 0 &&
                bytes(dataRef).length > 0
        );
        if (correctionOf != 0) {
            ProductionRecord storage old = records[correctionOf];
            require(
                old.hiveId == hiveId &&
                    old.status == RecordStatus.Accepted &&
                    old.correctedBy == 0 &&
                    old.sourceId == sourceId &&
                    old.payloadHash != payloadHash
            );
        }
        recordId = keccak256(abi.encode(hiveId, sourceId, observedAt, payloadHash));
        require(records[recordId].submittedBy == address(0), "Regjistrim i dyfishte");
        records[recordId] = ProductionRecord(
            recordId,
            hiveId,
            sourceId,
            observedAt,
            payloadHash,
            dataRef,
            RecordStatus.Pending,
            correctionOf,
            0,
            msg.sender,
            address(0)
        );
        submitted.push(recordId);
        submissionsByHive[hiveId].push(recordId);
        emit RecordSubmitted(recordId, hiveId, msg.sender);
    }
    function reviewRecord(
        bytes32 recordId,
        bool accept,
        string calldata reason
    ) external onlyProducer {
        ProductionRecord storage r = records[recordId];
        require(r.submittedBy != address(0), "Regjistrim i panjohur");
        require(r.status == RecordStatus.Pending, "Vendim ekzistues");
        require(registry.hiveOwner(r.hiveId) == msg.sender);
        r.reviewedBy = msg.sender;
        if (accept) {
            require(r.correctionOf == 0 || records[r.correctionOf].correctedBy == 0);
            r.status = RecordStatus.Accepted;
            hiveHistory[r.hiveId].push(recordId);
            if (r.correctionOf != bytes32(0)) records[r.correctionOf].correctedBy = recordId;
            emit RecordAccepted(recordId, r.hiveId, msg.sender);
        } else {
            require(bytes(reason).length > 0, "Mungon arsyeja");
            r.status = RecordStatus.Rejected;
            emit RecordRejected(recordId, r.hiveId, keccak256(bytes(reason)), msg.sender);
        }
    }

    function getRecord(bytes32 id) public view returns (ProductionRecord memory) {
        require(records[id].submittedBy != address(0));
        return records[id];
    }
    function getRecordsPage(
        bytes32 hiveId,
        uint8 status,
        uint256 cursor,
        uint256 limit
    ) external view returns (bytes32[] memory ids, uint256 nextCursor) {
        require(status <= 3, "Status i pavlefshem");
        require(limit > 0 && limit <= 50, "Faqe e pavlefshme");
        bytes32[] storage index = submissionsByHive[hiveId];
        uint256 end = cursor == 0 ? index.length : cursor;
        require(end <= index.length, "Kursor i pavlefshem");
        nextCursor = end > limit ? end - limit : 0;
        ids = new bytes32[](end - nextCursor);
        uint256 count;
        for (uint256 i = end; i > nextCursor; --i) {
            bytes32 id = index[i - 1];
            if (status == 3 || uint8(records[id].status) == status) ids[count++] = id;
        }
        assembly {
            mstore(ids, count)
        }
    }
    function getHiveHistory(bytes32 hiveId) external view returns (bytes32[] memory) {
        return hiveHistory[hiveId];
    }
    function getPendingRecords() external view returns (bytes32[] memory ids) {
        ids = new bytes32[](submitted.length);
        uint n;
        for (uint i; i < submitted.length; i++) {
            ProductionRecord storage r = records[submitted[i]];
            if (r.status == RecordStatus.Pending) ids[n++] = r.recordId;
        }
        assembly {
            mstore(ids, n)
        }
    }
    function getCorrectionHistory(bytes32 id) external view returns (bytes32[] memory ids) {
        require(records[id].submittedBy != address(0));
        while (records[id].correctionOf != 0) id = records[id].correctionOf;
        uint n;
        for (bytes32 k = id; k != 0; k = records[k].correctedBy) n++;
        ids = new bytes32[](n);
        for (uint i; i < n; i++) {
            ids[i] = id;
            id = records[id].correctedBy;
        }
    }
}
