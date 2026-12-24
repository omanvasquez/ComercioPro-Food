import React, { useState } from 'react';
import { X, Bike, Plus, Trash2, MessageCircle } from 'lucide-react';
import { useOperations } from '../../context/OperationsContext';
import { useAuth } from '../../context/AuthContext';

interface DriversModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DriversModal: React.FC<DriversModalProps> = ({ isOpen, onClose }) => {
  const { drivers, addDriver, toggleDriverActive, deleteDriver } = useOperations();
  const { isOwner } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [type, setType] = useState<'propio' | 'aliado'>('aliado');

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addDriver({
      name: name.trim(),
      phone: phone.trim() || undefined,
      whatsapp: phone.trim() || undefined,
      plate: plate.trim() || undefined,
      type,
      active: true,
    });
    setName('');
    setPhone('');
    setPlate('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[86vh] flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bike className="w-5 h-5 text-brand-gold-400" />
            <h3 className="font-black text-base">Motorizados / Delivery</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {isOwner && (
            <form onSubmit={handleAdd} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="font-black text-slate-800">Registrar motorizado</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Nombre (ej. José Moto)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
                <input
                  type="tel"
                  placeholder="WhatsApp (0412...)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                />
                <input
                  type="text"
                  placeholder="Placa / Moto (opc.)"
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
                />
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as 'propio' | 'aliado')}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="aliado">Aliado (cobra carrera)</option>
                  <option value="propio">Propio del local</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black flex items-center justify-center space-x-1"
              >
                <Plus className="w-4 h-4" />
                <span>Guardar Motorizado</span>
              </button>
            </form>
          )}

          {drivers.length === 0 ? (
            <p className="text-center text-slate-400 py-6">
              Aún no hay motorizados registrados. Agrégalos para asignar carreras y liquidarles al final del turno.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
              {drivers.map((d) => (
                <div key={d.id} className="p-3 flex items-center justify-between gap-2 bg-white">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-slate-900">{d.name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 uppercase">
                        {d.type || 'aliado'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {d.phone || 'Sin teléfono'} {d.plate ? `· ${d.plate}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    {d.phone && (
                      <a
                        href={`https://wa.me/${d.phone.replace(/\D/g, '').replace(/^0/, '58')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleDriverActive(d.id, !d.active)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                            d.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {d.active ? 'Activo' : 'Inactivo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDriver(d.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
