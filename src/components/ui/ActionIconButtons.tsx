import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';

interface ActionIconButtonsProps {
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  editHoverClassName?: string;
  muted?: boolean;
}

/**
 * Par padronizado de botões de ação rápida (Editar / Excluir) usado em listas de compras,
 * prestações, assinaturas, contas fixas e itens de cartão.
 */
export const ActionIconButtons: React.FC<ActionIconButtonsProps> = ({
  onEdit,
  onDelete,
  editLabel = 'Editar',
  deleteLabel = 'Excluir',
  editHoverClassName = 'hover:text-slate-900 hover:bg-slate-100',
  muted = false,
}) => {
  const baseColor = muted ? 'text-slate-300' : 'text-slate-400';

  return (
    <div className="flex items-center gap-1 shrink-0">
      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className={`p-1.5 rounded-lg ${baseColor} ${editHoverClassName} transition`}
          aria-label={editLabel}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={`p-1.5 rounded-lg ${baseColor} hover:text-rose-600 hover:bg-rose-50 transition`}
          aria-label={deleteLabel}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
