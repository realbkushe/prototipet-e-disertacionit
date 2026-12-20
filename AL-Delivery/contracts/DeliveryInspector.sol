pragma solidity ^0.8.24;
import "./DeliveryWorkflow.sol";
import "./InventoryLedger.sol";
import "./DeliveryHistory.sol";
contract DeliveryInspector {
    DeliveryWorkflow public immutable workflow;
    InventoryLedger public immutable inventory;
    DeliveryHistory public immutable history;
    constructor(address w, address i, address h) {
        workflow = DeliveryWorkflow(w);
        inventory = InventoryLedger(i);
        history = DeliveryHistory(h);
    }
    function inspect(
        uint256 requestId
    )
        external
        view
        returns (
            DeliveryWorkflow.DeliveryRequest memory request,
            uint256 senderBalance,
            uint256 receiverBalance,
            uint256 senderReserved,
            uint256 receiverReserved,
            uint256 recordsCount
        )
    {
        request = workflow.getRequest(requestId);
        senderBalance = inventory.getInventory(request.sender, request.productId);
        receiverBalance = inventory.getInventory(request.receiver, request.productId);
        senderReserved = inventory.getReservedInventory(request.sender, request.productId);
        receiverReserved = inventory.getReservedInventory(request.receiver, request.productId);
        recordsCount = history.getRecords(requestId).length;
    }
}
