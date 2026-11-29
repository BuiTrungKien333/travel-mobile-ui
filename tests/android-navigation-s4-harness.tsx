/** On-device test harness. Never imported by production routes; mount temporarily for a controlled smoke test. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { hideAsync } from "expo-splash-screen";
import { AppText } from "../src/components/ui/app-text";
import { AppButton } from "../src/components/ui/app-button";
import { useAppTheme } from "../src/hooks/use-app-theme";
import { NavigationGuidance } from "../src/features/navigation/components/navigation-guidance";
import { ForegroundNavigation } from "../src/features/navigation/services/foreground-navigation";
import { createNavigationPorts } from "../src/features/navigation/services/native-navigation-ports";
import { navigationRouteSchema } from "../src/features/navigation/types/navigation-contract";
import type { NavigationRoute, NavigationVehicle } from "../src/features/navigation/types/navigation-contract";
import { geometryDistances } from "../src/features/navigation/utils/navigation-location";

type Mode = "speed" | "events" | "unknown" | "expired";
function fixture(vehicle:NavigationVehicle, mode:Mode):NavigationRoute {
  const geometry=[{latitude:16,longitude:108},{latitude:16.001,longitude:108},{latitude:16.002,longitude:108},{latitude:16.004,longitude:108}];
  const lengths=geometryDistances(geometry), now=Date.now();
  const validFrom=new Date(now-60000).toISOString(), validUntil=new Date(now+(mode==='expired'?-1000:1800000)).toISOString();
  const source={id:'android-test',title:'DỮ LIỆU GIẢ LẬP — KHÔNG PHẢI BIỂN THẬT',url:'https://example.test/s4',
    license:'Test fixture only',attribution:'S4 Android test fixture',verifiedAt:validFrom};
  const common={legIndex:0,vehicle,validFrom,validUntil,source};
  const types=['SPEED_LIMIT','SPEED_CAMERA','RED_LIGHT_CAMERA','OBSTACLE','ROADWORKS'] as const;
  return navigationRouteSchema.parse({routeId:'11000000-0000-4000-8000-000000000004',generatedAt:new Date(now).toISOString(),vehicle,
    waypoints:[geometry[0],{...geometry[3],name:'Điểm cuối giả lập'}],placeIds:[],distanceMeters:lengths[3],durationSeconds:120,
    provider:'geoapify-routing',preference:'FASTEST_AVAILABLE',dataAvailability:{speedLimits:mode==='unknown'?'UNKNOWN':'PARTIAL',roadAlerts:mode==='events'?'PARTIAL':'UNKNOWN'},
    legs:[{distanceMeters:lengths[3],durationSeconds:120,geometry,steps:[
      {fromIndex:0,toIndex:1,distanceMeters:lengths[1],durationSeconds:30,maneuver:{type:'StartAt',streets:['Tuyến kiểm thử'],roundaboutExit:null}},
      {fromIndex:1,toIndex:2,distanceMeters:lengths[2]-lengths[1],durationSeconds:30,maneuver:{type:'Right',streets:['Điểm rẽ giả lập'],roundaboutExit:null}},
      {fromIndex:2,toIndex:3,distanceMeters:lengths[3]-lengths[2],durationSeconds:60,maneuver:{type:'Straight',streets:[],roundaboutExit:null}},
      {fromIndex:3,toIndex:3,distanceMeters:0,durationSeconds:0,maneuver:{type:'DestinationReached',streets:[],roundaboutExit:null}},
    ]}],attributions:['S4 TEST ONLY — no live route/provider calls'],
    safety:mode==='unknown'?null:{routeId:'11000000-0000-4000-8000-000000000004',
      speedZones:[{...common,id:'zone',fromMeters:40,toMeters:300,limitKmh:vehicle==='DRIVE'?60:40}],
      events:mode==='events'?types.map((type,index)=>({...common,id:`event-${type}`,type,atMeters:120+index*40,limitKmh:type==='SPEED_LIMIT'?40:null})):[]},
  });
}

export function S4AndroidHarness() {
  const theme=useAppTheme();
  const [vehicle,setVehicle]=useState<NavigationVehicle>('TWO_WHEELER');
  const [voice,setVoice]=useState(true), [vibration,setVibration]=useState(true);
  const [metrics,setMetrics]=useState({routes:0,speech:0,done:0,vibrate:0,cancel:0,watch:0,remove:0,last:''});
  const [session]=useState(()=>{
    const base=createNavigationPorts(); let identity='s4-test:A'; let selected:Mode='speed';
    const add=(key:keyof Omit<typeof metrics,'last'>,last?:string)=>setMetrics(value=>({...value,[key]:value[key]+1,...(last?{last}: {})}));
    const runtime=new ForegroundNavigation({...base,enabled:true,identity:()=>identity,online:async()=>false,
      route:async request=>{add('routes');return fixture(request.vehicle,selected);},
      watch:async(receive,fail)=>{add('watch');const watch=await base.watch(receive,fail);return {remove(){add('remove');watch.remove();}};},
      speech:{available:base.speech.available,stop:base.speech.stop,speak(text,fail,done){add('speech',text);base.speech.speak(text,fail,()=>{add('done');done?.();});}},
      haptics:{alert(){add('vibrate');base.haptics?.alert();},cancel(){add('cancel');base.haptics?.cancel();}},
    });
    return {runtime,select(mode:Mode){selected=mode;},changeIdentity(){identity=identity==='s4-test:A'?'s4-test:B':'s4-test:A';runtime.reconcile();}};
  });
  const runtime=session.runtime;
  const state=useSyncExternalStore(runtime.subscribe,runtime.getSnapshot,runtime.getSnapshot);
  useEffect(()=>{
    void hideAsync().catch(()=>console.warn('S4_ANDROID splash hide failed'));
    const subscription=AppState.addEventListener('change',value=>{if(value==='active')void runtime.resume();else runtime.pause();});
    const tick=setInterval(()=>runtime.tick(),1000);
    return ()=>{clearInterval(tick);subscription.remove();runtime.stop();};
  },[runtime]);
  useEffect(()=>{console.info('S4_ANDROID',JSON.stringify({phase:state.phase,gps:state.gps,speed:state.fix?.speedKmh??null,
    heading:state.fix?.heading??null,accuracy:state.fix?.accuracy??null,limit:state.safety.speedLimit?.limitKmh??null,
    red:state.safety.overspeed,events:state.safety.events.map(event=>event.type),voice:state.voice,error:state.error,
    ...metrics}));},[state,metrics]);
  const preview=(mode:Mode)=>{runtime.stop();session.select(mode);void runtime.preview({vehicle,destinations:[{latitude:16.004,longitude:108}]});};
  return <SafeAreaView style={{flex:1,backgroundColor:theme.colors.background}}>
    <ScrollView contentContainerStyle={{padding:theme.spacing.md,gap:theme.spacing.sm}}>
      <AppText variant="sectionTitle">{'KIỂM THỬ S4 · DỮ LIỆU GIẢ LẬP'}</AppText>
      <AppText variant="caption">{'Không gọi API lấy tuyến/Geoapify. GPS, TTS, rung dùng native Android. Không xác minh biển thật.'}</AppText>
      <View style={{flexDirection:'row',gap:theme.spacing.sm}}>
        {(['TWO_WHEELER','DRIVE'] as const).map(item=><AppButton key={item} size="small" variant={vehicle===item?'primary':'outline'} onPress={()=>{runtime.stop();setVehicle(item);}}>{item==='DRIVE'?'Ô tô test':'Xe máy test'}</AppButton>)}
        <AppButton size="small" variant="outline" onPress={()=>session.changeIdentity()}>{'Đổi phiên test'}</AppButton>
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:theme.spacing.sm}}>
        <AppButton size="small" onPress={()=>preview('speed')}>{'Tốc độ test'}</AppButton>
        <AppButton size="small" onPress={()=>preview('events')}>{'5 cảnh báo test'}</AppButton>
        <AppButton size="small" onPress={()=>preview('unknown')}>{'Unknown test'}</AppButton>
        <AppButton size="small" onPress={()=>preview('expired')}>{'Hết hạn test'}</AppButton>
      </View>
      <AppText variant="caption">{`${state.phase} · GPS ${state.gps} · TTS ${state.voice} · limit ${state.safety.speedLimit?.limitKmh??'unknown'} · red ${state.safety.overspeed}`}</AppText>
      <AppText variant="caption">{`route ${metrics.routes} · speech ${metrics.speech} · done ${metrics.done} · rung ${metrics.vibrate} · watch ${metrics.watch}/${metrics.remove}`}</AppText>
      {state.error?<AppText tone="error">{state.error}</AppText>:null}
      <NavigationGuidance state={state} mapReady voiceEnabled={voice} vibrationEnabled={vibration}
        onStart={()=>void runtime.start()} onStop={()=>runtime.stop()} onNext={()=>void runtime.next()} onRetryReroute={()=>void runtime.retryReroute()}
        onVoiceToggle={()=>{setVoice(!voice);runtime.setVoiceEnabled(!voice);}} onVibrationToggle={()=>{setVibration(!vibration);runtime.setVibrationEnabled(!vibration);}} />
    </ScrollView>
  </SafeAreaView>;
}
