import React, { useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, UploadCloud, CheckCircle, AlertTriangle, 
  Download, Package, User, FileDigit, DollarSign,
  ChevronRight, RefreshCw, XCircle
} from 'lucide-react';

// --- Interfaces ---
interface NfeData {
  numero: string;
  cliente: string;
  valor: string;
  pesoLOrig: string;
  pesoBOrig: string;
  pesoLNovo: string;
  pesoBNovo: string;
  changedL: boolean;
  changedB: boolean;
  wasCorrected: boolean;
}

interface ProcessResult {
  data: NfeData;
  xmlString: string;
  filename: string;
  error?: string;
}

// --- Helper Functions ---
const getTagValue = (doc: Document | Element, tagName: string): string | null => {
  const el = doc.getElementsByTagName(tagName)[0] || doc.getElementsByTagNameNS("*", tagName)[0];
  return el ? el.textContent : null;
};

const needsCorrection = (val: string | null | undefined): boolean => {
  if (!val || val.trim() === "") return true;
  const num = parseFloat(val);
  if (isNaN(num) || num === 0) return true;
  return false;
};

// --- Main XML Processing Function ---
const processNfeXml = (xmlContent: string, filename: string): ProcessResult => {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, "text/xml");

    // Check for parsing errors
    if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
      return { data: {} as NfeData, xmlString: "", filename, error: "Arquivo XML inválido ou corrompido." };
    }

    // Identify standard tags
    let infNFe = xmlDoc.getElementsByTagName("infNFe")[0] || xmlDoc.getElementsByTagNameNS("*", "infNFe")[0];
    if (!infNFe) {
      return { data: {} as NfeData, xmlString: "", filename, error: "Tag <infNFe> não encontrada. O arquivo não parece ser uma NF-e." };
    }

    const ns = infNFe.namespaceURI || "http://www.portalfiscal.inf.br/nfe";

    // Extract basic data for display
    const numero = getTagValue(xmlDoc, "nNF") || "N/A";
    const destNode = xmlDoc.getElementsByTagName("dest")[0] || xmlDoc.getElementsByTagNameNS("*", "dest")[0];
    const cliente = destNode ? getTagValue(destNode, "xNome") || "Desconhecido" : "N/A";
    const totalNode = xmlDoc.getElementsByTagName("total")[0] || xmlDoc.getElementsByTagNameNS("*", "total")[0];
    const valor = totalNode ? getTagValue(totalNode, "vNF") || "0.00" : "0.00";

    const pesoLOrig = getTagValue(xmlDoc, "pesoL") || "";
    const pesoBOrig = getTagValue(xmlDoc, "pesoB") || "";

    let changedL = false;
    let changedB = false;

    // Navigate or create <transp>
    let transp = infNFe.getElementsByTagName("transp")[0] || infNFe.getElementsByTagNameNS("*", "transp")[0];
    if (!transp) {
      transp = xmlDoc.createElementNS(ns, "transp");
      // Try to append after <total> for better structure, fallback to end of infNFe
      if (totalNode && totalNode.nextSibling) {
        infNFe.insertBefore(transp, totalNode.nextSibling);
      } else {
        infNFe.appendChild(transp);
      }
      
      const modFrete = xmlDoc.createElementNS(ns, "modFrete");
      modFrete.textContent = "0";
      transp.appendChild(modFrete);
    }

    // Navigate or create <vol> inside <transp>
    let vol = transp.getElementsByTagName("vol")[0] || transp.getElementsByTagNameNS("*", "vol")[0];
    if (!vol) {
      vol = xmlDoc.createElementNS(ns, "vol");
      transp.appendChild(vol);

      const esp = xmlDoc.createElementNS(ns, "esp");
      esp.textContent = "caixa";
      vol.appendChild(esp);
    }

    // Navigate or create <pesoL> and <pesoB> inside <vol>
    const findOrAppend = (parent: Element, tagName: string): Element => {
      let node = parent.getElementsByTagName(tagName)[0] || parent.getElementsByTagNameNS("*", tagName)[0];
      if (!node || node.parentNode !== parent) { // Ensure it actually belongs to the current vol, though usually there's only one
        node = xmlDoc.createElementNS(ns, tagName);
        parent.appendChild(node);
      }
      return node;
    }

    const pesoLNode = findOrAppend(vol, "pesoL");
    const pesoBNode = findOrAppend(vol, "pesoB");

    // Correct if necessary
    if (needsCorrection(pesoLNode.textContent)) {
      pesoLNode.textContent = "0.030";
      changedL = true;
    }
    if (needsCorrection(pesoBNode.textContent)) {
      pesoBNode.textContent = "0.030";
      changedB = true;
    }

    // Serialize back to string
    const serializer = new XMLSerializer();
    let newXmlString = serializer.serializeToString(xmlDoc);

    // Prepend XML declaration if the parser stripped it
    if (!newXmlString.trim().toLowerCase().startsWith("<?xml")) {
      newXmlString = '<?xml version="1.0" encoding="UTF-8"?>\n' + newXmlString;
    }

    const resultData: NfeData = {
      numero,
      cliente,
      valor,
      pesoLOrig: pesoLOrig,
      pesoBOrig: pesoBOrig,
      pesoLNovo: pesoLNode.textContent || "0.030",
      pesoBNovo: pesoBNode.textContent || "0.030",
      changedL,
      changedB,
      wasCorrected: changedL || changedB
    };

    return { data: resultData, xmlString: newXmlString, filename };

  } catch (err: any) {
    return { data: {} as NfeData, xmlString: "", filename, error: `Erro no processamento: ${err.message}` };
  }
};


// --- Main Component ---
export default function App() {
  const [isHovering, setIsHovering] = useState(false);
  const [result, setResult] = useState<ProcessResult | null>(null);

  const handleFileProcess = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith('.xml')) {
      alert("Por favor, selecione um arquivo XML.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        const processed = processNfeXml(content, file.name);
        setResult(processed);
      }
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsHovering(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  }, [handleFileProcess]);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsHovering(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsHovering(false);
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileProcess(e.target.files[0]);
    }
  }, [handleFileProcess]);

  const resetState = () => setResult(null);

  const handleDownload = () => {
    if (!result || !result.xmlString) return;
    const blob = new Blob([result.xmlString], { type: "text/xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const outName = result.filename.replace(".xml", "_corrigido.xml");
    link.href = url;
    link.download = outName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatCurrency = (val: string) => {
    const num = parseFloat(val);
    if (isNaN(num)) return val;
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num);
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-800 font-sans selection:bg-blue-100 selection:text-blue-900">
      
      {/* Header */}
      <header className="bg-white border-b border-neutral-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-2 flex items-center justify-center rounded-lg shadow-sm">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-semibold text-lg leading-tight text-neutral-900">NFeAutoFix</h1>
              <span className="text-xs text-neutral-500 font-medium uppercase tracking-wider">Módulo de Expedição</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div
              key="upload-zone"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="max-w-2xl mx-auto"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-2 tracking-tight">Correção Automática de Pesos</h2>
                <p className="text-neutral-600">Garanta que suas notas fiscais tenham o peso configurado corretamente antes da emissão de etiquetas.</p>
              </div>

              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`
                  relative group cursor-pointer border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200
                  ${isHovering 
                    ? "border-blue-500 bg-blue-50/50 scale-[1.01] shadow-lg shadow-blue-100" 
                    : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-neutral-50"}
                `}
              >
                <div className="absolute inset-0 opacity-0 group-hover:opacity-10 pointer-events-none transition-opacity bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-400 via-transparent to-transparent" />
                
                <input
                  type="file"
                  accept=".xml"
                  onChange={handleFileInput}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                
                <div className="relative z-0 flex flex-col items-center gap-4">
                  <div className={`p-4 rounded-full transition-colors ${isHovering ? "bg-blue-100 text-blue-600" : "bg-neutral-100 text-neutral-500 group-hover:bg-blue-50 group-hover:text-blue-500"}`}>
                    <UploadCloud className="w-10 h-10" />
                  </div>
                  <div>
                    <p className="text-lg font-medium text-neutral-700">
                      Arraste o arquivo XML da NF-e ou <span className="text-blue-600 font-semibold underline decoration-blue-200 underline-offset-4">clique para procurar</span>
                    </p>
                    <p className="text-sm text-neutral-500 mt-2">
                      Apenas arquivos .xml são suportados
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="mt-8 bg-neutral-100/80 rounded-xl p-5 border border-neutral-200 text-sm text-neutral-600">
                 <h4 className="font-semibold text-neutral-800 mb-2 flex items-center gap-2">
                   <AlertTriangle className="w-4 h-4 text-amber-500" />
                   Regras Aplicadas Automaticamente:
                 </h4>
                 <ul className="list-disc pl-5 space-y-1">
                   <li>Verifica existência de <code>&lt;transp&gt;</code> e <code>&lt;vol&gt;</code>.</li>
                   <li>Valida os campos de Transporte (Peso Líquido e Peso Bruto).</li>
                   <li>Preenche com <code>0.030</code> caso estejam vazios ou zerados.</li>
                   <li>Prepara a estrutura 100% válida para sistemas de etiquetas.</li>
                 </ul>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="result-dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-6"
            >
              {result.error ? (
                <div className="bg-red-50 border-l-4 border-red-500 p-6 rounded-r-xl shadow-sm">
                   <div className="flex items-start gap-4">
                     <XCircle className="w-8 h-8 text-red-500 shrink-0" />
                     <div>
                       <h3 className="text-lg font-semibold text-red-800 mb-1">Falha no Processamento</h3>
                       <p className="text-red-700">{result.error}</p>
                     </div>
                   </div>
                   <button 
                      onClick={resetState}
                      className="mt-4 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-800 font-medium rounded-lg transition-colors flex items-center gap-2"
                   >
                     <RefreshCw className="w-4 h-4" />
                     Tentar Outro Arquivo
                   </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                    <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Resumo da Nota Fiscal</h2>
                    <button 
                      onClick={resetState}
                      className="text-neutral-500 hover:text-neutral-800 text-sm font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Analisar outra nota
                    </button>
                  </div>

                  {/* Status Banner */}
                  <div className={`p-4 sm:p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
                    result.data.wasCorrected 
                      ? "bg-amber-50 border-amber-200" 
                      : "bg-emerald-50 border-emerald-200"
                  }`}>
                    <div className="flex items-center gap-3">
                      {result.data.wasCorrected ? (
                        <div className="bg-amber-100 p-2 rounded-full">
                          <CheckCircle className="w-6 h-6 text-amber-600" />
                        </div>
                      ) : (
                        <div className="bg-emerald-100 p-2 rounded-full">
                          <CheckCircle className="w-6 h-6 text-emerald-600" />
                        </div>
                      )}
                      
                      <div>
                        <h3 className={`font-semibold text-lg ${result.data.wasCorrected ? "text-amber-900" : "text-emerald-900"}`}>
                          {result.data.wasCorrected ? "Correções Aplicadas" : "Arquivo já estava correto"}
                        </h3>
                        <p className={`text-sm ${result.data.wasCorrected ? "text-amber-700" : "text-emerald-700"}`}>
                          {result.data.wasCorrected 
                            ? "XML corrigido com sucesso e pronto para geração de etiqueta." 
                            : "Nenhuma correção foi necessária nos pesos desta nota."}
                        </p>
                      </div>
                    </div>
                
                    <button 
                      onClick={handleDownload}
                      className="shrink-0 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-xl shadow-sm hover:shadow transition-all active:scale-95"
                    >
                      <Download className="w-5 h-5" />
                      BAIXAR XML {result.data.wasCorrected ? "CORRIGIDO" : ""}
                    </button>
                  </div>

                  {/* Dashboard Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white p-5 rounded-xl border border-neutral-200 shadow-sm">
                      <div className="flex items-center gap-2 text-neutral-500 mb-3">
                        <FileDigit className="w-4 h-4" />
                        <span className="text-sm font-medium uppercase tracking-wider">Número da NF</span>
                      </div>
                      <p className="text-xl font-semibold text-neutral-900 truncate" title={result.data.numero}>
                        {result.data.numero}
                      </p>
                    </div>

                    <div className="bg-white p-5 rounded-xl border border-neutral-200 shadow-sm lg:col-span-2">
                      <div className="flex items-center gap-2 text-neutral-500 mb-3">
                        <User className="w-4 h-4" />
                        <span className="text-sm font-medium uppercase tracking-wider">Cliente (Destinatário)</span>
                      </div>
                      <p className="text-xl font-semibold text-neutral-900 truncate" title={result.data.cliente}>
                        {result.data.cliente}
                      </p>
                    </div>

                    <div className="bg-white p-5 rounded-xl border border-neutral-200 shadow-sm">
                      <div className="flex items-center gap-2 text-neutral-500 mb-3">
                        <DollarSign className="w-4 h-4" />
                        <span className="text-sm font-medium uppercase tracking-wider">Valor Total</span>
                      </div>
                      <p className="text-xl font-semibold text-neutral-900 truncate">
                        {formatCurrency(result.data.valor)}
                      </p>
                    </div>
                  </div>

                  <hr className="border-neutral-200 my-4" />

                  {/* Modifications Detail */}
                  <h3 className="text-lg font-semibold text-neutral-900">Detalhes dos Volumes (Pesos)</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Peso Líquido Card */}
                    <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="bg-neutral-50 px-5 py-3 border-b border-neutral-200">
                         <span className="font-semibold text-neutral-700">Peso Líquido (&lt;pesoL&gt;)</span>
                      </div>
                      <div className="p-5 flex-1 flex items-center justify-between">
                         <div>
                            <p className="text-sm text-neutral-500 mb-1">Encontrado no Arquivo</p>
                            <p className="text-lg font-medium text-neutral-800">
                              {result.data.pesoLOrig || <span className="text-neutral-400 italic">Vazio/Ausente</span>}
                            </p>
                         </div>
                         
                         {result.data.changedL && (
                           <>
                             <ChevronRight className="w-6 h-6 text-neutral-300" />
                             <div className="text-right">
                                <p className="text-sm font-medium text-amber-600 mb-1 flex items-center justify-end gap-1">
                                  <CheckCircle className="w-3.5 h-3.5" /> Corrigido para
                                </p>
                                <p className="text-xl font-bold text-amber-700">{result.data.pesoLNovo}</p>
                             </div>
                           </>
                         )}
                         {!result.data.changedL && (
                           <div className="text-right flex items-center text-emerald-600 font-medium text-sm gap-1 bg-emerald-50 px-3 py-1 rounded-full">
                               <CheckCircle className="w-4 h-4" /> Válido
                           </div>
                         )}
                      </div>
                    </div>

                    {/* Peso Bruto Card */}
                    <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="bg-neutral-50 px-5 py-3 border-b border-neutral-200">
                         <span className="font-semibold text-neutral-700">Peso Bruto (&lt;pesoB&gt;)</span>
                      </div>
                      <div className="p-5 flex-1 flex items-center justify-between">
                         <div>
                            <p className="text-sm text-neutral-500 mb-1">Encontrado no Arquivo</p>
                            <p className="text-lg font-medium text-neutral-800">
                              {result.data.pesoBOrig || <span className="text-neutral-400 italic">Vazio/Ausente</span>}
                            </p>
                         </div>
                         
                         {result.data.changedB && (
                           <>
                             <ChevronRight className="w-6 h-6 text-neutral-300" />
                             <div className="text-right">
                                <p className="text-sm font-medium text-amber-600 mb-1 flex items-center justify-end gap-1">
                                  <CheckCircle className="w-3.5 h-3.5" /> Corrigido para
                                </p>
                                <p className="text-xl font-bold text-amber-700">{result.data.pesoBNovo}</p>
                             </div>
                           </>
                         )}
                         {!result.data.changedB && (
                           <div className="text-right flex items-center text-emerald-600 font-medium text-sm gap-1 bg-emerald-50 px-3 py-1 rounded-full">
                               <CheckCircle className="w-4 h-4" /> Válido
                           </div>
                         )}
                      </div>
                    </div>
                  </div>

                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

    </div>
  );
}
