pragma solidity ^0.8.24;

import "./IALDelivery.sol";

contract DeliveryHistory {
    struct ActionRecord {
        uint256 requestId;
        uint8 actionCode;
        address actor;
        uint64 timestamp;
        uint256 blockNumber;
        string note;
        uint256 senderBalance;
        uint256 receiverBalance;
    }

    IActorRegistry public immutable actorRegistry;
    address public workflow;

    mapping(uint256 => ActionRecord[]) private recordsByRequest;

    event WorkflowConfigured(address indexed workflow);
    event ActionRecorded(
        uint256 indexed requestId,
        uint8 indexed actionCode,
        address indexed actor,
        uint64 timestamp,
        uint256 blockNumber
    );

    modifier onlyCentralOperator() {
        require(msg.sender == actorRegistry.centralOperator(), "Vetem operatori qendror");
        _;
    }

    modifier onlyWorkflow() {
        require(msg.sender == workflow, "Vetem kontrata e rrjedhes");
        _;
    }

    constructor(address actorRegistryAddress) {
        require(actorRegistryAddress != address(0), "Regjistri i aktoreve mungon");
        actorRegistry = IActorRegistry(actorRegistryAddress);
    }

    function setWorkflow(address workflowAddress) external onlyCentralOperator {
        require(workflow == address(0), "Rrjedha eshte konfiguruar");
        require(workflowAddress != address(0), "Adrese e pavlefshme");
        workflow = workflowAddress;
        emit WorkflowConfigured(workflowAddress);
    }

    function recordAction(
        uint256 requestId,
        uint8 actionCode,
        address actor,
        string calldata note,
        uint256 senderBalance,
        uint256 receiverBalance
    ) external onlyWorkflow {
        ActionRecord memory record = ActionRecord({
            requestId: requestId,
            actionCode: actionCode,
            actor: actor,
            timestamp: uint64(block.timestamp),
            blockNumber: block.number,
            note: note,
            senderBalance: senderBalance,
            receiverBalance: receiverBalance
        });

        recordsByRequest[requestId].push(record);
        emit ActionRecorded(requestId, actionCode, actor, record.timestamp, record.blockNumber);
    }

    function getRecords(uint256 requestId) external view returns (ActionRecord[] memory) {
        return recordsByRequest[requestId];
    }
}
