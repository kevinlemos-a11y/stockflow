import { FormEvent, useState } from 'react';
import { Download, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, downloadAuthenticatedFile } from '../services/api';
import { CategoryItem } from '../types/inventory';

interface SettingsPageProps {
  categories: CategoryItem[];
  onDataUpdated: (message: string) => void;
}

export function SettingsPage({ categories, onDataUpdated }: SettingsPageProps) {
  const { company, user, updateCompanyState } = useAuth();

  const [name, setName] = useState(company?.name ?? '');
  const [cnpj, setCnpj] = useState(company?.cnpj ?? '');
  const [segment, setSegment] = useState(company?.segment ?? 'Comércio em Geral');
  const [phone, setPhone] = useState(company?.phone ?? '');
  const [nearMinPercent, setNearMinPercent] = useState(String(company?.nearMinPercent ?? 25));
  const [savingCompany, setSavingCompany] = useState(false);
  const [companyError, setCompanyError] = useState<string | null>(null);

  const [newCategory, setNewCategory] = useState('');
  const [catError, setCatError] = useState<string | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [savingPass, setSavingPass] = useState(false);

  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const handleSaveCompany = async (e: FormEvent) => {
    e.preventDefault();
    const pct = Number(nearMinPercent);
    if (!name.trim()) {
      setCompanyError('Informe o nome da empresa.');
      return;
    }
    if (!Number.isInteger(pct) || pct < 0 || pct > 200) {
      setCompanyError('A margem de alerta próximo ao mínimo deve ser entre 0% e 200%.');
      return;
    }

    setSavingCompany(true);
    setCompanyError(null);
    try {
      const res = await api.company.updateSettings({
        name: name.trim(),
        cnpj: cnpj.trim(),
        segment: segment.trim(),
        phone: phone.trim(),
        nearMinPercent: pct,
      });
      updateCompanyState(res.company);
      onDataUpdated('Configurações da empresa atualizadas.');
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : 'Erro ao atualizar empresa.');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) {
      setCatError('Digite o nome da nova categoria.');
      return;
    }
    setSavingCat(true);
    setCatError(null);
    try {
      await api.company.createCategory(newCategory.trim());
      setNewCategory('');
      onDataUpdated('Categoria adicionada com sucesso.');
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Erro ao adicionar categoria.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryItem) => {
    setCatError(null);
    try {
      await api.company.deleteCategory(cat.id);
      onDataUpdated(`Categoria "${cat.name}" removida.`);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Erro ao remover categoria.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      setPassError('Informe a senha atual e uma nova senha com no mínimo 8 caracteres.');
      return;
    }
    setSavingPass(true);
    setPassError(null);
    try {
      const res = await api.auth.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      onDataUpdated(res.message);
    } catch (err) {
      setPassError(err instanceof Error ? err.message : 'Erro ao alterar senha.');
    } finally {
      setSavingPass(false);
    }
  };

  const handleBackup = async () => {
    setDownloadingBackup(true);
    try {
      await downloadAuthenticatedFile('/api/company/backup', 'stockflow-backup.json');
      onDataUpdated('Backup completo da empresa exportado em JSON.');
    } finally {
      setDownloadingBackup(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Configurações da Empresa e Segurança
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Personalize parâmetros operacionais, categorias isoladas da conta, senha e backup de
          dados.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Company Settings */}
        <form
          onSubmit={handleSaveCompany}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Dados Empresariais</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Identificação do ambiente multiempresa ({company?.id})
              </p>
            </div>
            <span className="text-xs font-mono text-blue-700 font-medium">
              Plano: {company?.planTier?.toUpperCase() ?? 'STARTER'}
            </span>
          </div>

          {companyError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {companyError}
            </p>
          )}

          <div>
            <label htmlFor="cfg-name" className="block text-xs font-medium text-slate-700 mb-1">
              Nome da empresa <span className="text-red-600">*</span>
            </label>
            <input
              id="cfg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-cnpj" className="block text-xs font-medium text-slate-700 mb-1">
                CNPJ
              </label>
              <input
                id="cfg-cnpj"
                type="text"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="cfg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Telefone comercial
              </label>
              <input
                id="cfg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-segment" className="block text-xs font-medium text-slate-700 mb-1">
                Segmento
              </label>
              <input
                id="cfg-segment"
                type="text"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="cfg-near" className="block text-xs font-medium text-slate-700 mb-1">
                Margem p/ "Próximo do mínimo" (%)
              </label>
              <input
                id="cfg-near"
                type="number"
                min={0}
                max={200}
                value={nearMinPercent}
                onChange={(e) => setNearMinPercent(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingCompany}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {savingCompany ? 'Salvando...' : 'Salvar Configurações'}
            </button>
          </div>
        </form>

        {/* Categories Management */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">Categorias da Empresa</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Organize seus produtos por grupos exclusivos da sua operação.
            </p>
          </div>

          {catError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {catError}
            </p>
          )}

          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Nova categoria (ex.: Congelados)"
              className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={savingCat}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Adicionar
            </button>
          </form>

          <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {categories.map((cat) => (
              <li key={cat.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-slate-800">{cat.name}</span>
                  <span className="ml-2 text-xs font-mono tabular-nums text-slate-400">
                    ({cat.productCount} {cat.productCount === 1 ? 'produto' : 'produtos'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteCategory(cat)}
                  title="Remover categoria"
                  aria-label={`Remover categoria ${cat.name}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Password Change */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="w-4.5 h-4.5 text-blue-600" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Segurança do Usuário</h3>
              <p className="text-xs text-slate-500">Conectado como {user?.email}</p>
            </div>
          </div>

          {passError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {passError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cur-pass" className="block text-xs font-medium text-slate-700 mb-1">
                Senha atual
              </label>
              <input
                id="cur-pass"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="new-pass" className="block text-xs font-medium text-slate-700 mb-1">
                Nova senha (mín. 8)
              </label>
              <input
                id="new-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={savingPass}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0B1E3B] rounded-lg hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPass ? 'Atualizando...' : 'Alterar Senha'}
            </button>
          </div>
        </form>

        {/* Backup & Recovery */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">Backup e Portabilidade</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Exporte uma cópia integral e isolada dos dados da sua empresa em formato JSON.
            </p>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            O arquivo inclui dados cadastrais da empresa, categorias, fornecedores, catálogo de
            produtos e histórico completo de movimentações de estoque.
          </p>

          <div className="pt-2">
            <button
              type="button"
              disabled={downloadingBackup}
              onClick={() => void handleBackup()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60"
            >
              <Download className="w-4 h-4 text-blue-600" aria-hidden="true" />
              {downloadingBackup ? 'Gerando backup...' : 'Baixar Backup Completo (JSON)'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
