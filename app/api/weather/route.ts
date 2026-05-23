import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// 기상청 ASOS 관측소 ID 매핑
const LOCATION_STN_IDS: Record<string, string> = {
  '서울': '108',
  '부산': '159',
  '대구': '143',
  '인천': '112',
  '광주': '156',
  '대전': '133',
  '울산': '152',
  '세종': '239',
  '경기': '119',
  '강원': '101',
  '충북': '131',
  '충남': '177',
  '전북': '146',
  '전남': '165',
  '경북': '136',
  '경남': '155',
  '제주': '184',
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const location = searchParams.get('location');

  if (!location) {
    return NextResponse.json({ error: 'Location parameter is required' }, { status: 400 });
  }

  const stnId = LOCATION_STN_IDS[location];
  if (!stnId) {
    return NextResponse.json({ error: 'Unsupported location for weather API' }, { status: 400 });
  }

  const today = new Date();
  today.setDate(today.getDate() - 1); 
  const targetDateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const dateObj = today.toISOString().slice(0, 10);

  const { data: existingLog } = await supabase
    .from('weather_logs')
    .select('*')
    .eq('location', location)
    .eq('date', dateObj)
    .single();

  if (existingLog) {
    return NextResponse.json({ source: 'db_cache', data: existingLog });
  }

  const API_KEY = process.env.WEATHER_API_KEY;
  if (!API_KEY) {
    return NextResponse.json({ error: 'Weather API Key is not configured' }, { status: 500 });
  }

  try {
    const url = `http://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList?serviceKey=${encodeURIComponent(API_KEY)}&pageNo=1&numOfRows=24&dataType=JSON&dataCd=ASOS&dateCd=HR&startDt=${targetDateStr}&startHh=01&endDt=${targetDateStr}&endHh=23&stnIds=${stnId}`;
    
    const response = await fetch(url);
    const json = await response.json();

    const items = json?.response?.body?.items?.item || [];
    if (items.length === 0) {
      throw new Error('No weather data found for the date');
    }

    const tas: number[] = [];
    const hms: number[] = [];
    const rns: number[] = [];

    for (const w of items) {
      if (w.ta !== undefined && w.ta !== '') tas.push(parseFloat(w.ta));
      if (w.hm !== undefined && w.hm !== '') hms.push(parseFloat(w.hm));
      if (w.rn !== undefined && w.rn !== '') rns.push(parseFloat(w.rn));
    }

    const temp_max = tas.length > 0 ? Math.max(...tas) : 20.0;
    const temp_min = tas.length > 0 ? Math.min(...tas) : 10.0;
    const humidity_avg = hms.length > 0 ? hms.reduce((a, b) => a + b, 0) / hms.length : 50.0;
    const precipitation = rns.reduce((a, b) => a + b, 0);

    const insertData = {
      location,
      date: dateObj,
      temp_min: parseFloat(temp_min.toFixed(1)),
      temp_max: parseFloat(temp_max.toFixed(1)),
      humidity_avg: parseFloat(humidity_avg.toFixed(1)),
      precipitation: parseFloat(precipitation.toFixed(1)),
    };

    const { data: newLog, error: dbError } = await supabase
      .from('weather_logs')
      .insert(insertData)
      .select()
      .single();

    if (dbError) {
      console.error('DB Insert Error:', dbError);
      throw new Error('Failed to cache weather data in DB');
    }

    return NextResponse.json({ source: 'api', data: newLog });

  } catch (error: any) {
    console.error('Weather API Error:', error);
    const fallbackData = {
      location,
      date: dateObj,
      temp_min: 10.0,
      temp_max: 20.0,
      humidity_avg: 50.0,
      precipitation: 0.0,
      is_fallback: true
    };
    await supabase.from('weather_logs').insert(fallbackData);
    return NextResponse.json({ source: 'fallback', data: fallbackData }, { status: 200 });
  }
}
