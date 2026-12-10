import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { supabase } from '../src/supabase';
import { theme as t } from '../src/theme';

const stages = [
  ['purchased','Compra confirmada'],['auction_yard','En patio de subasta'],
  ['us_transport','Transporte terrestre en EE. UU.'],['origin_port','En puerto de salida'],
  ['ocean_transit','En tránsito marítimo'],['guatemala_arrival','Llegada a Guatemala'],
  ['customs','Proceso de aduana'],['ready_for_delivery','Listo para entrega'],['delivered','Entregado'],
] as const;
type Shipment = { id:string; customer_id:string; brand:string; model:string; vehicle_year:number; source:string; lot_number:string|null; current_stage:string; estimated_arrival:string|null; email?:string|null };

export default function AdminImportaciones() {
  const [authorized,setAuthorized]=useState(false);
  const [loading,setLoading]=useState(true);
  const [rows,setRows]=useState<Shipment[]>([]);
  const [email,setEmail]=useState('');
  const [brand,setBrand]=useState('');
  const [model,setModel]=useState('');
  const [year,setYear]=useState(String(new Date().getFullYear()));
  const [source,setSource]=useState<'copart'|'iaai'|'other'>('copart');
  const [lot,setLot]=useState('');
  const [vin,setVin]=useState('');
  const [arrival,setArrival]=useState('');
  const [stage,setStage]=useState<Record<string,string>>({});
  const [note,setNote]=useState<Record<string,string>>({});
  const [saving,setSaving]=useState(false);

  const load=useCallback(async()=>{
    if(!supabase){setLoading(false);return;}
    const {data:auth}=await supabase.auth.getUser();
    if(!auth.user){router.replace('/cuenta');return;}
    const {data:profile}=await supabase.from('profiles').select('role').eq('id',auth.user.id).single();
    if(profile?.role!=='admin'){setAuthorized(false);setLoading(false);return;}
    setAuthorized(true);
    const {data,error}=await supabase.from('import_shipments').select('id,customer_id,brand,model,vehicle_year,source,lot_number,current_stage,estimated_arrival').order('created_at',{ascending:false});
    if(error){Alert.alert('Error',error.message);setLoading(false);return;}
    const customerIds=[...new Set((data??[]).map((item:any)=>item.customer_id))];
    const {data:profiles}=customerIds.length
      ? await supabase.from('profiles').select('id,email').in('id',customerIds)
      : {data:[]};
    const emailById=new Map<string,string|null>();
    (profiles??[]).forEach((profile:any)=>emailById.set(profile.id,profile.email));
    setRows((data??[]).map((item:any)=>({...item,email:emailById.get(item.customer_id)??null})));
    setLoading(false);
  },[]);

  useEffect(()=>{load();},[load]);

  const createShipment=async()=>{
    if(!supabase||!email.trim()||!brand.trim()||!model.trim()||!year.trim()){Alert.alert('Datos incompletos','Ingresa correo del cliente, marca, modelo y año.');return;}
    setSaving(true);
    try{
      const {data:customer,error:customerError}=await supabase.from('profiles').select('id,email').eq('email',email.trim().toLowerCase()).single();
      if(customerError||!customer)throw new Error('No encontramos una cuenta con ese correo. El cliente debe registrarse primero.');
      const {data:auth}=await supabase.auth.getUser();
      const {data:shipment,error}=await supabase.from('import_shipments').insert({
        customer_id:customer.id,brand:brand.trim(),model:model.trim(),vehicle_year:Number(year),
        source,lot_number:lot.trim()||null,vin:vin.trim()||null,estimated_arrival:arrival||null,created_by:auth.user?.id
      }).select('id').single();
      if(error)throw error;
      const {error:eventError}=await supabase.from('import_tracking_events').insert({
        shipment_id:shipment.id,stage:'purchased',title:'Compra confirmada',
        details:'Tu vehículo fue registrado para seguimiento en tuvehiculoGT.',created_by:auth.user?.id
      });
      if(eventError)throw eventError;
      setEmail('');setBrand('');setModel('');setLot('');setVin('');setArrival('');
      Alert.alert('Importación registrada','El cliente ya puede consultar el seguimiento desde su cuenta.');
      await load();
    }catch(e:any){Alert.alert('No fue posible registrar',e.message||'Error inesperado.');}
    finally{setSaving(false);}
  };

  const publishUpdate=async(row:Shipment)=>{
    if(!supabase)return;
    const next=stage[row.id]||row.current_stage;
    const title=stages.find(item=>item[0]===next)?.[1]||'Actualización de importación';
    const details=note[row.id]?.trim()||'El estado de tu vehículo fue actualizado.';
    setSaving(true);
    try{
      const {data:auth}=await supabase.auth.getUser();
      const {error:updateError}=await supabase.from('import_shipments').update({current_stage:next}).eq('id',row.id);
      if(updateError)throw updateError;
      const {error:eventError}=await supabase.from('import_tracking_events').insert({
        shipment_id:row.id,stage:next,title,details,created_by:auth.user?.id
      });
      if(eventError)throw eventError;
      setNote(prev=>({...prev,[row.id]:''}));
      await load();
      Alert.alert('Seguimiento actualizado','El cliente podrá ver la nueva etapa y la novedad.');
    }catch(e:any){Alert.alert('Error al actualizar',e.message||'Error inesperado.');}
    finally{setSaving(false);}
  };

  const field=(value:string,onChangeText:(v:string)=>void,placeholder:string,keyboardType:any='default')=>(
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={t.muted}
      keyboardType={keyboardType} autoCapitalize="none"
      style={{backgroundColor:t.white,borderWidth:1,borderColor:t.border,borderRadius:10,padding:12,color:t.ink}}/>
  );

  return <SafeAreaView style={{flex:1,backgroundColor:t.bg}} edges={['top','bottom']}>
    <ScrollView contentContainerStyle={{padding:18,paddingBottom:40,gap:14,maxWidth:850,width:'100%',alignSelf:'center'}}>
      <Pressable onPress={()=>router.back()}><Text style={{color:t.blue,fontWeight:'800'}}>‹ Volver</Text></Pressable>
      <Text style={{fontSize:26,fontWeight:'900',color:t.navy}}>Administración de importaciones</Text>
      {loading&&<ActivityIndicator size="large" color={t.blue}/>}
      {!loading&&!authorized&&<Text style={{color:'#B42318'}}>Acceso restringido. Esta sección es exclusiva del administrador.</Text>}
      {authorized&&<>
        <View style={{backgroundColor:t.white,borderWidth:1,borderColor:t.border,borderRadius:16,padding:15,gap:10}}>
          <Text style={{color:t.ink,fontSize:18,fontWeight:'900'}}>Registrar vehículo adquirido</Text>
          {field(email,setEmail,'Correo de la cuenta del cliente','email-address')}
          {field(brand,setBrand,'Marca')}
          {field(model,setModel,'Modelo')}
          {field(year,setYear,'Año','numeric')}
          <View style={{flexDirection:'row',gap:8}}>
            {(['copart','iaai','other'] as const).map(item=><Pressable key={item} onPress={()=>setSource(item)} style={{backgroundColor:source===item?t.navy:t.bg,padding:10,borderRadius:9}}><Text style={{color:source===item?t.white:t.ink,fontWeight:'800'}}>{item.toUpperCase()}</Text></Pressable>)}
          </View>
          {field(lot,setLot,'Número de lote (opcional)')}
          {field(vin,setVin,'VIN (opcional)')}
          {field(arrival,setArrival,'Llegada estimada YYYY-MM-DD')}
          <Pressable disabled={saving} onPress={createShipment} style={{backgroundColor:t.blue,padding:14,borderRadius:10,alignItems:'center'}}><Text style={{color:t.white,fontWeight:'900'}}>{saving?'Guardando…':'Registrar importación'}</Text></Pressable>
        </View>
        <Text style={{fontSize:19,fontWeight:'900',color:t.ink}}>Vehículos en seguimiento</Text>
        {rows.map(row=><View key={row.id} style={{backgroundColor:t.white,borderWidth:1,borderColor:t.border,borderRadius:15,padding:14,gap:9}}>
          <Text style={{fontWeight:'900',fontSize:16,color:t.ink}}>{row.brand} {row.model} {row.vehicle_year}</Text>
          <Text style={{color:t.muted,fontSize:12}}>Cliente: {row.email||row.customer_id} · {row.source.toUpperCase()} {row.lot_number||''}</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
            {stages.map(item=><Pressable key={item[0]} onPress={()=>setStage(prev=>({...prev,[row.id]:item[0]}))} style={{padding:7,borderRadius:8,backgroundColor:(stage[row.id]||row.current_stage)===item[0]?t.navy:t.bg}}><Text style={{fontSize:10,color:(stage[row.id]||row.current_stage)===item[0]?t.white:t.ink,fontWeight:'700'}}>{item[1]}</Text></Pressable>)}
          </View>
          {field(note[row.id]||'',v=>setNote(prev=>({...prev,[row.id]:v})),'Novedad visible para el cliente (opcional)')}
          <Pressable disabled={saving} onPress={()=>publishUpdate(row)} style={{backgroundColor:t.blue,padding:12,borderRadius:9,alignItems:'center'}}><Text style={{color:t.white,fontWeight:'900'}}>Publicar actualización</Text></Pressable>
        </View>)}
        {rows.length===0&&<Text style={{color:t.muted}}>Todavía no hay importaciones registradas.</Text>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
