import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme as t } from '../src/theme';

type AuctionSource = 'Copart' | 'IAAI';

type AuctionVehicle = {
  id: string;
  source: AuctionSource;
  brand: string;
  model: string;
  year: number;
  mileage: string;
  location: string;
  damage: string;
  referenceBidUsd: number;
  note: string;
};

const DEMO_VEHICLES: AuctionVehicle[] = [
  {
    id: 'demo-copart-001',
    source: 'Copart',
    brand: 'Toyota',
    model: 'RAV4 XLE',
    year: 2021,
    mileage: '48,200 mi',
    location: 'Texas, Estados Unidos',
    damage: 'Daño frontal (ejemplo)',
    referenceBidUsd: 4500,
    note: 'Registro demostrativo. No corresponde a un lote publicado por Copart.',
  },
  {
    id: 'demo-iaai-001',
    source: 'IAAI',
    brand: 'Honda',
    model: 'Civic EX',
    year: 2020,
    mileage: '52,100 mi',
    location: 'Florida, Estados Unidos',
    damage: 'Daño lateral (ejemplo)',
    referenceBidUsd: 3800,
    note: 'Registro demostrativo. No corresponde a un lote publicado por IAAI.',
  },
  {
    id: 'demo-copart-002',
    source: 'Copart',
    brand: 'Hyundai',
    model: 'Tucson SEL',
    year: 2022,
    mileage: '36,700 mi',
    location: 'Georgia, Estados Unidos',
    damage: 'Daño posterior (ejemplo)',
    referenceBidUsd: 5200,
    note: 'Registro demostrativo. No corresponde a un lote publicado por Copart.',
  },
  {
    id: 'demo-iaai-002',
    source: 'IAAI',
    brand: 'Ford',
    model: 'F-150 XLT',
    year: 2019,
    mileage: '68,400 mi',
    location: 'California, Estados Unidos',
    damage: 'Daño por granizo (ejemplo)',
    referenceBidUsd: 6100,
    note: 'Registro demostrativo. No corresponde a un lote publicado por IAAI.',
  },
];

const usd = (amount: number) =>
  'US$' + amount.toLocaleString('en-US', { maximumFractionDigits: 0 });

export default function Importar() {
  const [source, setSource] = useState<'Todos' | AuctionSource>('Todos');
  const [search, setSearch] = useState('');

  const vehicles = useMemo(
    () =>
      DEMO_VEHICLES.filter(vehicle => {
        const matchesSource = source === 'Todos' || vehicle.source === source;
        const text = `${vehicle.brand} ${vehicle.model} ${vehicle.year} ${vehicle.location}`.toLowerCase();
        return matchesSource && text.includes(search.trim().toLowerCase());
      }),
    [source, search]
  );

  const showDetails = (vehicle: AuctionVehicle) => {
    Alert.alert(
      `${vehicle.brand} ${vehicle.model} ${vehicle.year}`,
      `Fuente: ${vehicle.source}\nUbicación: ${vehicle.location}\nKilometraje: ${vehicle.mileage}\nCondición ilustrativa: ${vehicle.damage}\nPrecio de referencia: ${usd(vehicle.referenceBidUsd)}\n\n${vehicle.note}\n\nEl costo de importación a Guatemala requiere una cotización individual de transporte, impuestos, gastos de subasta y nacionalización.`,
      [{ text: 'Entendido' }]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          padding: 18,
          paddingBottom: 36,
          gap: 16,
          maxWidth: 1000,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={{ color: t.blue, fontWeight: '800' }}>‹ Volver</Text>
        </Pressable>

        <View style={{ backgroundColor: t.navy, borderRadius: 20, padding: 20, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="boat-outline" size={25} color="#8FD5FF" />
            <Text style={{ color: '#8FD5FF', fontWeight: '900', letterSpacing: 1 }}>
              IMPORTACIÓN DESDE ESTADOS UNIDOS
            </Text>
          </View>
          <Text style={{ color: t.white, fontSize: 27, fontWeight: '900' }}>
            Encuentra tu próximo vehículo en subasta
          </Text>
          <Text style={{ color: '#E0EDF7', fontSize: 14, lineHeight: 21 }}>
            Explora ejemplos de oportunidades de Copart e IAAI y solicita una evaluación para traer tu vehículo a Guatemala.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {['Copart', 'IAAI'].map(name => (
              <View key={name} style={{ backgroundColor: '#174B78', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 }}>
                <Text style={{ color: t.white, fontWeight: '800' }}>{name}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ backgroundColor: '#FFF4E2', padding: 13, borderRadius: 12, gap: 4 }}>
          <Text style={{ color: '#7B4A00', fontWeight: '900' }}>Catálogo de demostración</Text>
          <Text style={{ color: '#7B4A00', fontSize: 12, lineHeight: 18 }}>
            Los vehículos, daños y precios mostrados son datos ficticios para probar la experiencia. No son lotes activos ni ofertas verificadas de Copart o IAAI.
          </Text>
        </View>

        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '900' }}>Oportunidades de ejemplo</Text>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar marca, modelo o año"
          placeholderTextColor={t.muted}
          style={{
            backgroundColor: t.white,
            borderColor: t.border,
            borderWidth: 1,
            borderRadius: 12,
            padding: 14,
            color: t.ink,
            fontSize: 15,
          }}
        />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['Todos', 'Copart', 'IAAI'] as const).map(item => (
            <Pressable
              key={item}
              onPress={() => setSource(item)}
              style={{
                paddingVertical: 9,
                paddingHorizontal: 15,
                borderRadius: 22,
                backgroundColor: source === item ? t.navy : t.white,
                borderWidth: 1,
                borderColor: t.border,
              }}
            >
              <Text style={{ color: source === item ? t.white : t.ink, fontWeight: '800' }}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        {vehicles.map(vehicle => (
          <View
            key={vehicle.id}
            style={{
              backgroundColor: t.white,
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: 16,
              padding: 14,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View
                style={{
                  width: 92,
                  height: 82,
                  borderRadius: 12,
                  backgroundColor: t.sky,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="car-sport" size={48} color={t.blue} />
                <Text style={{ color: t.muted, fontSize: 9, fontWeight: '700' }}>FOTO DEMO</Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <View style={{ backgroundColor: '#EAF5FC', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 }}>
                    <Text style={{ color: t.blue, fontSize: 10, fontWeight: '900' }}>{vehicle.source}</Text>
                  </View>
                  <Text style={{ color: t.muted, fontSize: 10, fontWeight: '700' }}>EJEMPLO</Text>
                </View>
                <Text style={{ color: t.ink, fontSize: 17, fontWeight: '900' }}>
                  {vehicle.brand} {vehicle.model}
                </Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  {vehicle.year} · {vehicle.mileage}
                </Text>
                <Text style={{ color: t.muted, fontSize: 11 }}>{vehicle.location}</Text>
              </View>
            </View>

            <View style={{ backgroundColor: t.bg, borderRadius: 10, padding: 11, gap: 4 }}>
              <Text style={{ color: t.muted, fontSize: 11 }}>Daño / condición (dato ilustrativo)</Text>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 13 }}>{vehicle.damage}</Text>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View>
                <Text style={{ color: t.muted, fontSize: 11 }}>Precio de referencia de subasta</Text>
                <Text style={{ color: t.blue, fontSize: 21, fontWeight: '900' }}>{usd(vehicle.referenceBidUsd)}</Text>
              </View>
              <Pressable
                onPress={() => showDetails(vehicle)}
                style={{ backgroundColor: t.blue, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10 }}
              >
                <Text style={{ color: t.white, fontWeight: '900', fontSize: 12 }}>Ver detalles</Text>
              </Pressable>
            </View>
            <Text style={{ color: t.muted, fontSize: 10, lineHeight: 15 }}>
              Precio ilustrativo. No incluye comisión, transporte, impuestos ni nacionalización.
            </Text>
          </View>
        ))}

        {vehicles.length === 0 && (
          <View style={{ alignItems: 'center', padding: 24, gap: 8 }}>
            <Ionicons name="search-outline" size={34} color={t.muted} />
            <Text style={{ color: t.muted }}>No encontramos vehículos con esos criterios.</Text>
          </View>
        )}

        <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 14, gap: 6 }}>
          <Text style={{ color: t.ink, fontWeight: '900' }}>Siguiente etapa: inventario real</Text>
          <Text style={{ color: t.muted, fontSize: 12, lineHeight: 18 }}>
            Esta pantalla queda preparada como demostración. La conexión con inventario real requerirá validar el acceso autorizado a los datos de cada plataforma, sus condiciones de uso y la actualización de lotes y precios.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
