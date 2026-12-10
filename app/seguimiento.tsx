import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../src/supabase';
import { theme as t } from '../src/theme';

type Shipment = {
  id: string; brand: string; model: string; vehicle_year: number; source: string;
  lot_number: string | null; vin: string | null; current_stage: string;
  estimated_arrival: string | null; customer_status: string;
};
type TrackingEvent = {
  id: string; shipment_id: string; stage: string; title: string;
  details: string | null; location: string | null; event_at: string;
};

const stages = [
  ['purchased', 'Compra confirmada'],
  ['auction_yard', 'En patio de subasta'],
  ['us_transport', 'Transporte terrestre en EE. UU.'],
  ['origin_port', 'En puerto de salida'],
  ['ocean_transit', 'En tránsito marítimo'],
  ['guatemala_arrival', 'Llegada a Guatemala'],
  ['customs', 'Proceso de aduana'],
  ['ready_for_delivery', 'Listo para entrega'],
  ['delivered', 'Entregado'],
] as const;

export default function Seguimiento() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) { setError('El servicio de seguimiento no está configurado.'); setLoading(false); return; }
    setLoading(true); setError('');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace('/cuenta?returnTo=%2Fseguimiento'); return; }
    const { data, error: shipmentError } = await supabase
      .from('import_shipments')
      .select('id, brand, model, vehicle_year, source, lot_number, vin, current_stage, estimated_arrival, customer_status')
      .eq('customer_id', auth.user.id)
      .order('created_at', { ascending: false });
    if (shipmentError) { setError('No fue posible cargar tus importaciones.'); setLoading(false); return; }
    const rows = (data ?? []) as Shipment[];
    setShipments(rows);
    if (rows.length) {
      const { data: timeline, error: timelineError } = await supabase
        .from('import_tracking_events')
        .select('id, shipment_id, stage, title, details, location, event_at')
        .in('shipment_id', rows.map(row => row.id))
        .order('event_at', { ascending: false });
      if (timelineError) setError('Se cargó el vehículo, pero no fue posible consultar sus novedades.');
      setEvents((timeline ?? []) as TrackingEvent[]);
    } else setEvents([]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top','bottom']}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 36, gap: 16, maxWidth: 850, width: '100%', alignSelf: 'center' }}>
        <Pressable onPress={() => router.back()}><Text style={{ color: t.blue, fontWeight: '800' }}>‹ Volver</Text></Pressable>
        <View style={{ gap: 5 }}>
          <Text style={{ color: t.navy, fontSize: 27, fontWeight: '900' }}>Seguimiento de mi vehículo</Text>
          <Text style={{ color: t.muted, lineHeight: 20 }}>Consulta privada de tus vehículos adquiridos e importados por tuvehiculoGT.</Text>
        </View>
        {loading && <ActivityIndicator size="large" color={t.blue} />}
        {!!error && <Text style={{ color: '#B42318' }}>{error}</Text>}
        {!loading && shipments.length === 0 && !error && (
          <View style={{ backgroundColor: t.white, borderRadius: 16, padding: 22, alignItems: 'center', gap: 10 }}>
            <Ionicons name="car-outline" size={42} color={t.blue} />
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>Aún no tienes importaciones asignadas</Text>
            <Text style={{ color: t.muted, textAlign: 'center' }}>Cuando adquieras un vehículo y sea registrado por el administrador, aparecerá aquí.</Text>
          </View>
        )}
        {shipments.map(shipment => {
          const currentIndex = stages.findIndex(stage => stage[0] === shipment.current_stage);
          const shipmentEvents = events.filter(event => event.shipment_id === shipment.id);
          return (
            <View key={shipment.id} style={{ backgroundColor: t.white, borderRadius: 18, borderWidth: 1, borderColor: t.border, padding: 16, gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <Text style={{ color: t.navy, fontWeight: '900', fontSize: 19, flex: 1 }}>{shipment.brand} {shipment.model} {shipment.vehicle_year}</Text>
                <View style={{ backgroundColor: '#EAF5FC', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15 }}><Text style={{ color: t.blue, fontSize: 11, fontWeight: '800' }}>{stages[currentIndex]?.[1] ?? 'En proceso'}</Text></View>
              </View>
              <Text style={{ color: t.muted, fontSize: 12 }}>Origen: {shipment.source.toUpperCase()} {shipment.lot_number ? ' · Lote ' + shipment.lot_number : ''}</Text>
              {!!shipment.vin && <Text style={{ color: t.muted, fontSize: 12 }}>VIN: {shipment.vin}</Text>}
              {!!shipment.estimated_arrival && <Text style={{ color: t.ink, fontSize: 13, fontWeight: '700' }}>Llegada estimada: {new Date(shipment.estimated_arrival + 'T12:00:00').toLocaleDateString('es-GT')}</Text>}
              <View style={{ gap: 12 }}>
                {stages.map((stage, index) => {
                  const complete = index <= currentIndex;
                  return (
                    <View key={stage[0]} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: complete ? t.green : '#E8EDF1', alignItems: 'center', justifyContent: 'center' }}>
                        {complete ? <Ionicons name="checkmark" size={15} color={t.white} /> : <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#9AA8B4' }} />}
                      </View>
                      <Text style={{ color: complete ? t.ink : t.muted, fontWeight: complete ? '800' : '500', fontSize: 13 }}>{stage[1]}</Text>
                    </View>
                  );
                })}
              </View>
              <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12, gap: 10 }}>
                <Text style={{ color: t.ink, fontWeight: '900' }}>Últimas actualizaciones</Text>
                {shipmentEvents.length === 0 && <Text style={{ color: t.muted, fontSize: 12 }}>Todavía no hay novedades publicadas.</Text>}
                {shipmentEvents.map(event => (
                  <View key={event.id} style={{ borderLeftWidth: 3, borderLeftColor: t.blue, paddingLeft: 10, gap: 3 }}>
                    <Text style={{ color: t.ink, fontWeight: '800' }}>{event.title}</Text>
                    {!!event.details && <Text style={{ color: t.muted, fontSize: 12, lineHeight: 17 }}>{event.details}</Text>}
                    {!!event.location && <Text style={{ color: t.muted, fontSize: 11 }}>{event.location}</Text>}
                    <Text style={{ color: t.muted, fontSize: 10 }}>{new Date(event.event_at).toLocaleString('es-GT')}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
        <Pressable onPress={load} style={{ backgroundColor: t.blue, borderRadius: 12, padding: 14, alignItems: 'center' }}>
          <Text style={{ color: t.white, fontWeight: '900' }}>Actualizar seguimiento</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
