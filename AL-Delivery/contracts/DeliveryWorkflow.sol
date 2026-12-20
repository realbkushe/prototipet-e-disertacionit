pragma solidity ^0.8.24;

import "./IALDelivery.sol";

contract DeliveryWorkflow {
    enum Direction {
        TransferToBusiness,
        ReturnToOperator
    }

    enum RequestStatus {
        None,
        Pending,
        Completed,
        Rejected
    }

    struct DeliveryRequest {
        uint256 id;
        Direction direction;
        address initiator;
        address sender;
        address receiver;
        bytes32 productId;
        uint256 quantity;
        RequestStatus status;
        uint64 createdAt;
        uint64 decidedAt;
        address decidedBy;
        string rejectionReason;
    }

    uint8 private constant ACTION_OPENED = 1;
    uint8 private constant ACTION_COMPLETED = 2;
    uint8 private constant ACTION_REJECTED = 3;

    IActorRegistry public immutable actorRegistry;
    IProductCatalog public immutable productCatalog;
    IInventoryLedger public immutable inventoryLedger;
    IDeliveryHistory public immutable deliveryHistory;

    uint256 public nextRequestId = 1;

    mapping(uint256 => DeliveryRequest) private requests;
    mapping(address => uint256[]) private requestIdsByAccount;

    event RequestOpened(
        uint256 indexed requestId,
        Direction indexed direction,
        address indexed initiator,
        address sender,
        address receiver,
        bytes32 productId,
        uint256 quantity,
        uint64 createdAt
    );

    event RequestRejected(
        uint256 indexed requestId,
        address indexed decidedBy,
        string reason,
        uint64 decidedAt
    );

    event RequestCompleted(
        uint256 indexed requestId,
        address indexed decidedBy,
        address indexed sender,
        address receiver,
        bytes32 productId,
        uint256 quantity,
        uint64 decidedAt
    );

    modifier onlyCentralOperator() {
        require(msg.sender == actorRegistry.centralOperator(), "Vetem operatori qendror");
        _;
    }

    modifier onlyActiveBusiness() {
        require(actorRegistry.isActiveBusiness(msg.sender), "Biznesi nuk eshte aktiv");
        _;
    }

    constructor(
        address actorRegistryAddress,
        address productCatalogAddress,
        address inventoryLedgerAddress,
        address deliveryHistoryAddress
    ) {
        require(actorRegistryAddress != address(0), "Regjistri i aktoreve mungon");
        require(productCatalogAddress != address(0), "Katalogu mungon");
        require(inventoryLedgerAddress != address(0), "Regjistri i inventarit mungon");
        require(deliveryHistoryAddress != address(0), "Historiku mungon");

        actorRegistry = IActorRegistry(actorRegistryAddress);
        productCatalog = IProductCatalog(productCatalogAddress);
        inventoryLedger = IInventoryLedger(inventoryLedgerAddress);
        deliveryHistory = IDeliveryHistory(deliveryHistoryAddress);
    }

    function createTransferRequest(
        address businessAccount,
        bytes32 productId,
        uint256 quantity
    ) external onlyCentralOperator returns (uint256 requestId) {
        require(actorRegistry.isActiveBusiness(businessAccount), "Biznes joaktiv");

        requestId = _openRequest(
            Direction.TransferToBusiness,
            actorRegistry.centralOperator(),
            businessAccount,
            productId,
            quantity
        );
    }

    function createReturnRequest(
        bytes32 productId,
        uint256 quantity
    ) external onlyActiveBusiness returns (uint256 requestId) {
        requestId = _openRequest(
            Direction.ReturnToOperator,
            msg.sender,
            actorRegistry.centralOperator(),
            productId,
            quantity
        );
    }

    function confirmRequest(uint256 requestId) external {
        DeliveryRequest storage request = requests[requestId];

        require(actorRegistry.isActiveParticipant(request.sender), "Dergues joaktiv");
        require(actorRegistry.isActiveParticipant(request.receiver), "Marres joaktiv");

        require(request.status == RequestStatus.Pending, "Kerkesa nuk eshte ne pritje");
        require(msg.sender == request.receiver, "Vetem pala marrese konfirmon");

        request.status = RequestStatus.Completed;
        request.decidedAt = uint64(block.timestamp);
        request.decidedBy = msg.sender;

        (uint256 senderBalance, uint256 receiverBalance) = inventoryLedger.settle(
            request.sender,
            request.receiver,
            request.productId,
            request.quantity
        );

        deliveryHistory.recordAction(
            request.id,
            ACTION_COMPLETED,
            msg.sender,
            "Kerkesa u konfirmua dhe inventaret u perditesuan",
            senderBalance,
            receiverBalance
        );

        emit RequestCompleted(
            request.id,
            msg.sender,
            request.sender,
            request.receiver,
            request.productId,
            request.quantity,
            request.decidedAt
        );
    }

    function rejectRequest(uint256 requestId, string calldata reason) external {
        DeliveryRequest storage request = requests[requestId];

        require(request.status == RequestStatus.Pending, "Kerkesa nuk eshte ne pritje");
        require(msg.sender == request.receiver, "Vetem pala marrese refuzon");
        require(bytes(reason).length > 0, "Arsyeja kerkohet");

        request.status = RequestStatus.Rejected;
        request.decidedAt = uint64(block.timestamp);
        request.decidedBy = msg.sender;
        request.rejectionReason = reason;

        inventoryLedger.release(request.sender, request.productId, request.quantity);

        deliveryHistory.recordAction(
            request.id,
            ACTION_REJECTED,
            msg.sender,
            reason,
            inventoryLedger.getInventory(request.sender, request.productId),
            inventoryLedger.getInventory(request.receiver, request.productId)
        );

        emit RequestRejected(request.id, msg.sender, reason, request.decidedAt);
    }

    function getRequest(uint256 requestId) external view returns (DeliveryRequest memory) {
        require(requests[requestId].status != RequestStatus.None, "Kerkesa nuk ekziston");
        return requests[requestId];
    }

    function getRequestIdsForAccount(address account) external view returns (uint256[] memory) {
        return requestIdsByAccount[account];
    }

    function _openRequest(
        Direction direction,
        address sender,
        address receiver,
        bytes32 productId,
        uint256 quantity
    ) internal returns (uint256 requestId) {
        // KF-AD-02 deri te KF-AD-06
        require(actorRegistry.isActiveParticipant(sender), "Dergues joaktiv");
        require(actorRegistry.isActiveParticipant(receiver), "Marres joaktiv");
        require(productCatalog.isActiveProduct(productId), "Produkt joaktiv");
        require(quantity > 0, "Sasia duhet te jete pozitive");
        require(sender != receiver, "Palet duhet te jene te ndryshme");
        require(
            inventoryLedger.getAvailableInventory(sender, productId) >= quantity,
            "Sasi e pamjaftueshme"
        );

        inventoryLedger.reserve(sender, productId, quantity);
        requestId = nextRequestId++;
        requests[requestId] = DeliveryRequest({
            id: requestId,
            direction: direction,
            initiator: msg.sender,
            sender: sender,
            receiver: receiver,
            productId: productId,
            quantity: quantity,
            status: RequestStatus.Pending,
            createdAt: uint64(block.timestamp),
            decidedAt: 0,
            decidedBy: address(0),
            rejectionReason: ""
        });

        requestIdsByAccount[sender].push(requestId);
        requestIdsByAccount[receiver].push(requestId);

        deliveryHistory.recordAction(
            requestId,
            ACTION_OPENED,
            msg.sender,
            "Kerkesa u hap dhe sasia u rezervua",
            inventoryLedger.getInventory(sender, productId),
            inventoryLedger.getInventory(receiver, productId)
        );

        emit RequestOpened(
            requestId,
            direction,
            msg.sender,
            sender,
            receiver,
            productId,
            quantity,
            requests[requestId].createdAt
        );
    }
}
