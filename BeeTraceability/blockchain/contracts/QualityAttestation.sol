pragma solidity ^0.8.24;
import "./ProductTraceability.sol";
contract QualityAttestation {
    ProductTraceability public immutable products;
    struct Attestation {
        address issuer;
        bytes32 documentHash;
        string referenceCode;
        uint64 issuedAt;
        bool active;
    }
    mapping(bytes32 => Attestation[]) private attestations;
    mapping(bytes32 => mapping(address => mapping(bytes32 => bool))) private recorded;
    event AttestationIssued(
        bytes32 indexed productId,
        address indexed issuer,
        bytes32 documentHash
    );
    event AttestationRevoked(bytes32 indexed productId, uint256 index, address indexed issuer);
    constructor(address productAddress) {
        products = ProductTraceability(productAddress);
    }
    function issue(
        bytes32 productId,
        bytes32 documentHash,
        string calldata referenceCode
    ) external {
        Product memory p = products.getProduct(productId);
        require(
            msg.sender == p.producer ||
                (p.status == ProductStatus.Published && msg.sender == p.verifiedBy),
            "Vetem palet perkatese"
        );
        require(
            documentHash != bytes32(0) &&
                bytes(referenceCode).length > 0 &&
                bytes(referenceCode).length <= 100,
            "Evidence e pavlefshme"
        );
        require(!recorded[productId][msg.sender][documentHash], "Evidence e perseritur");
        recorded[productId][msg.sender][documentHash] = true;
        attestations[productId].push(
            Attestation(msg.sender, documentHash, referenceCode, uint64(block.timestamp), true)
        );
        emit AttestationIssued(productId, msg.sender, documentHash);
    }
    function revoke(bytes32 productId, uint256 index) external {
        Attestation storage a = attestations[productId][index];
        require(a.issuer == msg.sender && a.active, "Vetem leshuesi");
        a.active = false;
        emit AttestationRevoked(productId, index, msg.sender);
    }
    function getAttestations(bytes32 productId) external view returns (Attestation[] memory) {
        products.getProduct(productId);
        return attestations[productId];
    }
}
