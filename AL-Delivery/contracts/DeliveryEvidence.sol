pragma solidity ^0.8.24;
import "./DeliveryWorkflow.sol";
contract DeliveryEvidence {
    DeliveryWorkflow public immutable workflow;
    struct Evidence {
        address submittedBy;
        bytes32 documentHash;
        uint64 timestamp;
    }
    mapping(uint256 => Evidence[]) private evidence;
    mapping(uint256 => mapping(address => mapping(bytes32 => bool))) private recorded;
    event EvidenceRecorded(
        uint256 indexed requestId,
        address indexed actor,
        bytes32 documentHash
    );
    constructor(address workflowAddress) {
        workflow = DeliveryWorkflow(workflowAddress);
    }
    function recordEvidence(uint256 requestId, bytes32 documentHash) external {
        DeliveryWorkflow.DeliveryRequest memory r = workflow.getRequest(requestId);
        require(
            r.status == DeliveryWorkflow.RequestStatus.Completed,
            "Kerkesa nuk eshte perfunduar"
        );
        require(msg.sender == r.sender || msg.sender == r.receiver, "Vetem palet e kerkeses");
        require(
            documentHash != bytes32(0) && !recorded[requestId][msg.sender][documentHash],
            "Evidence e pavlefshme ose e perseritur"
        );
        recorded[requestId][msg.sender][documentHash] = true;
        evidence[requestId].push(Evidence(msg.sender, documentHash, uint64(block.timestamp)));
        emit EvidenceRecorded(requestId, msg.sender, documentHash);
    }
    function getEvidence(uint256 requestId) external view returns (Evidence[] memory) {
        return evidence[requestId];
    }
}
