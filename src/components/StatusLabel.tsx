import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { MovementType, ReplenishmentStatus } from '../types/inventory';
import { StockLevelStatus } from '../utils/formatters';

interface StockStatusLabelProps {
  status: StockLevelStatus;
}

export function StockStatusLabel({ status }: StockStatusLabelProps) {
  if (status === 'esgotado') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0 text-red-600" aria-hidden="true" />
        Sem estoque
      </span>
    );
  }

  if (status === 'baixo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        Abaixo do mínimo
      </span>
    );
  }

  if (status === 'proximo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-blue-600" aria-hidden="true" />
        Próximo do mínimo
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
      Normal
    </span>
  );
}

interface MovementTypeLabelProps {
  type: MovementType;
}

export function MovementTypeLabel({ type }: MovementTypeLabelProps) {
  if (type === 'entrada') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        Entrada
      </span>
    );
  }

  if (type === 'ajuste') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 whitespace-nowrap">
        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
        Ajuste
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 whitespace-nowrap">
      <ArrowDownRight className="w-3.5 h-3.5 shrink-0 text-blue-600" aria-hidden="true" />
      Saída
    </span>
  );
}

interface ReplenishmentStatusLabelProps {
  status: ReplenishmentStatus;
}

export function ReplenishmentStatusLabel({ status }: ReplenishmentStatusLabelProps) {
  if (status === 'solicitado') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0 text-blue-600" aria-hidden="true" />
        Solicitado
      </span>
    );
  }

  if (status === 'recebido') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        Recebido
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      Pendente
    </span>
  );
}
