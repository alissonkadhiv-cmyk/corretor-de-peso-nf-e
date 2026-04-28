# 📦 NFeAutoFix — Corretor de Peso de NF-e

Ferramenta web para **correção automática dos campos de peso** (`<pesoL>` e `<pesoB>`) em arquivos XML de Nota Fiscal Eletrônica (NF-e), preparando-os para geração de etiquetas de expedição.

## ✨ Funcionalidades

- Upload de arquivo XML via **drag & drop** ou seletor de arquivo
- Leitura e validação da estrutura da NF-e
- Verificação dos campos `<transp>` e `<vol>`
- Preenchimento automático do Peso Líquido (`<pesoL>`) e Peso Bruto (`<pesoB>`) com `0.030` quando ausentes ou zerados
- Exibição de resumo: número da NF, cliente, valor total e status das correções
- Download imediato do XML corrigido

## 🚀 Demo

[**Acesse a aplicação online →**](https://corretor-de-peso-nf-e.vercel.app)

## 🛠️ Stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite 6](https://vitejs.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [Lucide Icons](https://lucide.dev/)

## ⚙️ Rodando Localmente

**Pré-requisitos:** Node.js 18+

```bash
# 1. Clone o repositório
git clone https://github.com/alissonkadhiv-cmyk/corretor-de-peso-nf-e.git
cd corretor-de-peso-nf-e

# 2. Instale as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev
```

Acesse em: `http://localhost:3000`

## 🏗️ Build para Produção

```bash
npm run build
```

Os arquivos serão gerados na pasta `dist/`.

## ☁️ Deploy na Vercel

O projeto está configurado para deploy automático na Vercel.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/alissonkadhiv-cmyk/corretor-de-peso-nf-e)

## 📂 Estrutura do Projeto

```
corretor-de-peso-nf-e/
├── src/
│   ├── App.tsx        # Componente principal e lógica de processamento XML
│   ├── main.tsx       # Ponto de entrada React
│   └── index.css      # Estilos globais
├── index.html         # Template HTML
├── vite.config.ts     # Configuração do Vite
├── vercel.json        # Configuração de deploy Vercel
└── package.json
```

## 📋 Regras de Correção Aplicadas

| Campo | Condição | Ação |
|-------|----------|------|
| `<pesoL>` | Vazio, `0` ou ausente | Preenche com `0.030` |
| `<pesoB>` | Vazio, `0` ou ausente | Preenche com `0.030` |
| `<transp>` | Ausente | Cria com `<modFrete>0</modFrete>` |
| `<vol>` | Ausente | Cria com `<esp>caixa</esp>` |

## 📄 Licença

MIT © 2025
