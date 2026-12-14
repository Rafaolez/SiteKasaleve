import '../css/CoresVariacao.css';

export default function CorProduto({ cor }) {
    if (!cor) return null;
    const hex = /^#[0-9a-f]{6}$/i.test(cor.hex || '') ? cor.hex : undefined;
    return (
        <div className="cpro-cor-produto">
            <strong>Cor do produto</strong>
            <span>
                <span className="cpro-cor-amostra" style={hex ? { background: hex } : undefined} aria-hidden="true" />
                {cor.nome}
            </span>
        </div>
    );
}
