// Complementa o app.json com o que muda entre os perfis do EAS (eas.json).
//
// HTTP sem criptografia só é liberado no perfil "teste", que fala com a API no computador pela rede de casa.
// O perfil "producao" usa a API na nuvem por HTTPS, e o Android bloqueia qualquer HTTP.
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ...(process.env.PERMITIR_HTTP === '1'
      ? [['expo-build-properties', { android: { usesCleartextTraffic: true } }]]
      : []),
  ],
});
