import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

function App() {
  const [file, setFile] = useState(null);
  const [documentType, setDocumentType] = useState('medical-procedures');
  const [status, setStatus] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef(null);

  async function extract(event) {
    event.preventDefault();
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') {
      setStatus({ error: true, text: 'Selecione um arquivo PDF.' });
      return;
    }

    setIsProcessing(true);
    setStatus({ text: 'Lendo e interpretando o documento…' });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const response = await fetch('/api/ProcessFile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileBase64: btoa(binary), type: documentType })
      });
      if (!response.ok) throw new Error(await response.text() || 'Não foi possível processar o arquivo.');

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `${file.name.replace(/\.pdf$/i, '')}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      window.alert('CSV gerado com sucesso.');
      setFile(null);
      setDocumentType('medical-procedures');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatus('');
      fileInputRef.current?.click();
    } catch (error) {
      setStatus({ error: true, text: `Erro: ${error.message}` });
    } finally {
      setIsProcessing(false);
    }
  }

  return <main className="card">
    <p className="eyebrow">UNIMED · CONTRATOS</p>
    <h1>Extrator de tabelas</h1>
    <p className="intro">Envie um PDF assinado digitalmente e baixe os dados estruturados em CSV.</p>
    <form onSubmit={extract}>
      <label htmlFor="documentType">Tipo de documento</label>
      <select id="documentType" value={documentType} onChange={event => setDocumentType(event.target.value)}>
        <option value="medical-procedures">Tabela de procedimentos médicos</option>
        <option value="remuneration">Tabela de remuneração de gabaritos</option>
      </select>
      <label htmlFor="pdfFile">Arquivo PDF</label>
      <input ref={fileInputRef} id="pdfFile" type="file" accept="application/pdf,.pdf" onChange={event => setFile(event.target.files?.[0] ?? null)} required />
      <p className="file-name">{file?.name ?? 'Nenhum arquivo selecionado'}</p>
      <button type="submit" disabled={isProcessing || !file}>{isProcessing ? 'Processando…' : 'Extrair CSV'}</button>
      <p className={status?.error ? 'error' : ''} role="status">{status?.text}</p>
    </form>
  </main>;
}

createRoot(document.querySelector('#root')).render(<App />);
