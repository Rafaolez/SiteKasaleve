import React from 'react';
import '../css/CoresVariacao.css';

function coresEmComum(variacao, atual) {
    return (variacao.cores || []).filter(cor =>
        (atual.cores || []).some(selecionada => selecionada.material === cor.material && selecionada.id === cor.id)
    ).length;
}

export default function CoresVariacao({ variacoes, atual, onSelecionar }) {
    if (!atual) return null;
    const materiais = new Map();
    variacoes.forEach((variacao, indice) => {
        if (variacao.tampo !== atual.tampo || variacao.medida !== atual.medida || variacao.tipoPe !== atual.tipoPe) return;
        const afinidade = coresEmComum(variacao, atual);
        for (const cor of variacao.cores || []) {
            if (!materiais.has(cor.material)) materiais.set(cor.material, new Map());
            const opcoes = materiais.get(cor.material);
            const existente = opcoes.get(cor.id);
            if (!existente || afinidade > existente.afinidade) opcoes.set(cor.id, { ...cor, indice, afinidade });
        }
    });
    return (
        <div className="cpro-cores-variacao">
            <strong>Cores e acabamentos</strong>
            {!materiais.size && <p>Nenhuma cor vinculada a esta opção.</p>}
            {[...materiais].map(([material, opcoes]) => (
                <fieldset key={material}>
                    <legend>{material}</legend>
                    <div className="cpro-cores-opcoes">
                        {[...opcoes.values()].map(({ id, nome, hex, indice }) => {
                            const selecionada = atual.cores?.some(cor => cor.material === material && cor.id === id) || false;
                            const swatch = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : undefined;
                            return (
                                <button key={id} type="button" aria-pressed={selecionada}
                                    onClick={() => { if (!selecionada) onSelecionar(indice); }}>
                                    <span className="cpro-cor-amostra" style={swatch ? { background: swatch } : undefined} aria-hidden="true" />
                                    {nome}
                                </button>
                            );
                        })}
                    </div>
                </fieldset>
            ))}
        </div>
    );
}
