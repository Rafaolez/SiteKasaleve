export function opcoesDeMedida(variacoes, atual) {
    const opcoes = new Map();
    variacoes.forEach((variacao, indice) => {
        if (!variacao.medida) return;
        const texto = [variacao.medida, variacao.tipoPe].filter(Boolean).join(' · ');
        const selecionada = atual?.medida === variacao.medida && atual?.tipoPe === variacao.tipoPe;
        if (!opcoes.has(texto) || variacao === atual) opcoes.set(texto, { texto, indice, selecionada });
    });
    return [...opcoes.values()];
}
