pragma solidity ^0.8.24;
enum RecordStatus {
    Pending,
    Accepted,
    Rejected
}
// KF-BT-01, KF-BT-03, KJF-BT-01, KJF-BT-03 dhe KJF-BT-05

struct ProductionRecord {
    bytes32 recordId;
    bytes32 hiveId;
    bytes32 sourceId;
    uint64 observedAt;
    bytes32 payloadHash;
    string dataRef;
    RecordStatus status;
    bytes32 correctionOf;
    bytes32 correctedBy;
    address submittedBy;
    address reviewedBy;
}
