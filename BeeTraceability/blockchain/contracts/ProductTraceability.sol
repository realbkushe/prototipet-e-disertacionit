pragma solidity ^0.8.24;
import "./interfaces/IApiaryRegistry.sol";
import "./interfaces/IBatchRegistry.sol";
import "./types/ProductTypes.sol";
contract ProductTraceability {
    IApiaryRegistry public immutable registry;
    IBatchRegistry public immutable batchRegistry;
    mapping(bytes32 => Product) private products;
    mapping(bytes32 => address) public assignedSeller;
    event ProductCreated(bytes32 indexed productId, bytes32 indexed batchId);
    event ProductPublished(bytes32 indexed productId, address seller);
    event SellerAssigned(bytes32 indexed productId, address indexed seller);
    constructor(address reg, address batches) {
        registry = IApiaryRegistry(reg);
        batchRegistry = IBatchRegistry(batches);
    }
    function createProduct(
        bytes32 productId,
        bytes32 batchId,
        bytes32 publicDataHash,
        string calldata publicDataRef
    ) external {
        Batch memory b = batchRegistry.getBatch(batchId);
        require(
            registry.isAuthorizedProducer(msg.sender) && b.producer == msg.sender && b.closed
        );
        require(
            productId != 0 &&
                products[productId].productId == 0 &&
                publicDataHash != 0 &&
                bytes(publicDataRef).length > 0
        );
        products[productId] = Product(
            productId,
            batchId,
            b.traceRoot,
            publicDataHash,
            publicDataRef,
            msg.sender,
            address(0),
            ProductStatus.Draft
        );
        emit ProductCreated(productId, batchId);
    }
    function verifyAndPublish(bytes32 productId) external {
        Product storage p = products[productId];
        require(
            registry.isAuthorizedSeller(msg.sender) &&
                p.productId != 0 &&
                p.status == ProductStatus.Draft
        );
        address seller = assignedSeller[productId];
        require(seller == address(0) || seller == msg.sender, "Produkti i eshte caktuar nje shitesi tjeter");
        Batch memory b = batchRegistry.getBatch(p.batchId);
        require(b.closed && b.traceRoot == p.traceRoot && b.producer == p.producer);
        p.status = ProductStatus.Published;
        p.verifiedBy = msg.sender;
        emit ProductPublished(productId, msg.sender);
    }
    function assignSeller(bytes32 productId, address seller) external {
        Product storage product = products[productId];
        require(
            registry.isAuthorizedProducer(msg.sender) &&
                product.producer == msg.sender &&
                product.status == ProductStatus.Draft
        );
        require(seller == address(0) || registry.isAuthorizedSeller(seller), "Shites i paautorizuar");
        assignedSeller[productId] = seller;
        emit SellerAssigned(productId, seller);
    }
    function getProduct(bytes32 id) public view returns (Product memory) {
        require(products[id].productId != 0);
        return products[id];
    }
    function getPublicTrace(bytes32 id) public view returns (Product memory p) {
        p = getProduct(id);
        require(p.status == ProductStatus.Published, "Produkti nuk eshte publikuar");
    }
    function getProductTrace(bytes32 id) external view returns (Product memory) {
        return getPublicTrace(id);
    }
}
