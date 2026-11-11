
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme as t } from '../src/theme';

export default function Subastas() {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5F8FB' }}
      edges={['top', 'bottom']}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: 36,
          gap: 18,
          maxWidth: 800,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
        >
          <Text style={{ color: t.blue, fontWeight: '800' }}>
            ‹ Volver
          </Text>
        </Pressable>

        <View
          style={{
            backgroundColor: t.navy,
            padding: 24,
            borderRadius: 20,
            gap: 12,
          }}
        >
          <Ionicons
            name="hammer-outline"
            size={38}
            color="#8FD5FF"
          />

          <Text
            style={{
              fontSize: 28,
              fontWeight: '900',
              color: t.white,
            }}
          >
            Subastas tuvehiculoGT
          </Text>

          <Text
            style={{
              fontSize: 15,
              lineHeight: 23,
              color: '#E0EDF7',
            }}
          >
            Módulo previsto para subastas de flotillas empresariales y
            vehículos de terceros. La arquitectura se prepara desde el
            inicio; la operación se activará después de cerrar acuerdos
            y definir las reglas.
          </Text>
        </View>

        <Text
          style={{
            fontSize: 20,
            fontWeight: '900',
            color: t.ink,
          }}
        >
          Funciones previstas
        </Text>

        {[
          'Eventos y fechas de subasta',
          'Lotes de vehículos con fotos e inspección',
          'Registro y validación de participantes',
          'Precio inicial e incrementos de puja',
          'Historial de ofertas con controles del servidor',
          'Adjudicación, resultados y comisiones',
        ].map((x, i) => (
          <View
            key={x}
            style={{
              flexDirection: 'row',
              gap: 12,
              alignItems: 'center',
              backgroundColor: t.white,
              borderColor: t.border,
              borderWidth: 1,
              borderRadius: 12,
              padding: 14,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: t.sky,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: t.blue, fontWeight: '900' }}>
                {i + 1}
              </Text>
            </View>

            <Text
              style={{
                flex: 1,
                color: t.ink,
                fontWeight: '700',
              }}
            >
              {x}
            </Text>
          </View>
        ))}

        <View
          style={{
            backgroundColor: '#FFF4E2',
            padding: 14,
            borderRadius: 12,
          }}
        >
          <Text style={{ color: '#7B4A00', fontWeight: '800' }}>
            Estado: próximamente
          </Text>

          <Text
            style={{
              color: '#7B4A00',
              marginTop: 5,
              lineHeight: 20,
            }}
          >
            No se aceptan pujas, pagos ni depósitos en esta versión.
            Las ofertas reales requieren validaciones, reglas de
            adjudicación y revisión legal/comercial.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
