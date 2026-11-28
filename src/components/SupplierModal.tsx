import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Supplier } from '../types/inventory';

interface SupplierModalProps {
  open: boolean;
  editingSupplier: Supplier | null;
  onSave: (data: {
    companyName: string;
    contactName: string;
    phone: string;
    whatsapp: string;
    email: string;
    notes: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function SupplierModal({
  open,
  editingSupplier,
  onSave,
  onClose,
}: SupplierModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSupplier) {
      setCompanyName(editingSupplier.companyName);
      setContactName(editingSupplier.contactName);
      setPhone(editingSupplier.phone);
      setWhatsapp(editingSupplier.whatsapp);
      setEmail(editingSupplier.email);
      setNotes(editingSupplier.notes);
    } else {
      setCompanyName('');
      setContactName('');
      setPhone('');
      setWhatsapp('');
      setEmail('');
      setNotes('');
    }
    setError(null);
    setSubmitting(false);
  }, [open, editingSupplier]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || companyName.trim().length < 2) {
      setError('Informe o nome da empresa fornecedora.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Informe um e-mail válido.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        notes: notes.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar fornecedor.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={submitting ? undefined : onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl z-10 max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="supplier-modal-title" className="text-lg font-semibold text-slate-900">
              {editingSupplier ? 'Editar Fornecedor' : 'Cadastrar Fornecedor'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Centralize contatos comerciais para agilizar pedidos de reposição.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="sup-company" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nome da empresa <span className="text-red-600">*</span>
            </label>
            <input
              id="sup-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ex.: Distribuidora Paulista Ltda"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sup-contact" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nome do contato
              </label>
              <input
                id="sup-contact"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ex.: Mariana Souza"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="sup-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                E-mail comercial
              </label>
              <input
                id="sup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vendas@fornecedor.com.br"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sup-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                Telefone
              </label>
              <input
                id="sup-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 3333-4444"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="sup-whatsapp" className="block text-sm font-medium text-slate-700 mb-1.5">
                WhatsApp
              </label>
              <input
                id="sup-whatsapp"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(11) 99999-8888"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sup-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
              Observações
            </label>
            <textarea
              id="sup-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prazo de entrega, pedido mínimo, condições de pagamento..."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting
                ? 'Salvando...'
                : editingSupplier
                ? 'Salvar Alterações'
                : 'Cadastrar Fornecedor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
