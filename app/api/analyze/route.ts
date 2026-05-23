import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// JSON 블록 추출 (마크다운 래핑 또는 순수 JSON 모두 처리)
function extractJSON(text: string): string {
  // ```json ... ``` 또는 ``` ... ``` 블록 추출
  const jsonBlock = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonBlock) return jsonBlock[1].trim();

  // { ... } 패턴으로 직접 추출
  const objectMatch = text.match(/\{[\s\S]*\}/);
  if (objectMatch) return objectMatch[0].trim();

  return text.trim();
}

export async function POST(request: Request) {
  try {
    const { materialId } = await request.json();

    if (!materialId) {
      return NextResponse.json({ error: 'materialId is required' }, { status: 400 });
    }

    // 1. 자재 정보 가져오기
    const { data: material, error: materialError } = await supabase
      .from('materials')
      .select('*')
      .eq('id', materialId)
      .single();

    if (materialError || !material) {
      throw new Error('Material not found');
    }

    // 2. 날씨 정보 가져오기 (자재 등록일 이후 날씨만)
    const storageStart = material.created_at.slice(0, 10); // YYYY-MM-DD
    const { data: weatherLogs } = await supabase
      .from('weather_logs')
      .select('*')
      .eq('location', material.storage_location)
      .gte('date', storageStart)
      .order('date', { ascending: true });

    let daily_records: Array<{
      date: string;
      t_max: number;
      t_min: number;
      rainfall: number;
      humidity: number;
    }> = [];

    if (weatherLogs && weatherLogs.length > 0) {
      daily_records = weatherLogs.map(log => ({
        date: log.date,
        t_max: parseFloat(log.temp_max),
        t_min: parseFloat(log.temp_min),
        rainfall: parseFloat(log.precipitation),
        humidity: parseFloat(log.humidity_avg),
      }));
    } else {
      // 날씨 데이터가 없으면 기본값으로 1일치 생성
      const today = new Date().toISOString().slice(0, 10);
      daily_records = [{ date: today, t_max: 20.0, t_min: 10.0, rainfall: 0.0, humidity: 55.0 }];
    }

    // 등록일로부터 경과 일수
    const createdDate = new Date(material.created_at);
    const todayDate = new Date();
    let period_days = Math.floor((todayDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    if (period_days < 1) period_days = 1;

    // 3. met.txt 시스템 프롬프트 읽기
    let systemPrompt = '';
    try {
      const metFilePath = path.join(process.cwd(), 'met.txt');
      systemPrompt = fs.readFileSync(metFilePath, 'utf8').trim();
    } catch (e) {
      console.error('met.txt 파일을 읽을 수 없습니다.', e);
      throw new Error('분석 설정(met.txt)을 찾을 수 없습니다.');
    }

    if (!systemPrompt) {
      throw new Error('met.txt가 비어있습니다. 시스템 프롬프트를 설정해주세요.');
    }

    const userInput = {
      environment: material.storage_environment,
      marine: material.marine_environment,
      material: material.material_type,
      period_days,
      daily_records,
    };

    // 4. Gemini 호출 — JSON 응답 강제
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = JSON.stringify(userInput, null, 2);
    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim();

    console.log('Gemini raw response:', responseText.slice(0, 500));

    // JSON 파싱
    let analysisResult;
    try {
      const cleanedText = extractJSON(responseText);
      analysisResult = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', responseText);
      throw new Error('AI 응답을 파싱하는 중 오류가 발생했습니다.');
    }

    // 결과 유효성 검사
    const di = typeof analysisResult.deterioration_index === 'number'
      ? Math.max(0, Math.min(100, analysisResult.deterioration_index))
      : 0;
    const ps = typeof analysisResult.priority_score === 'number'
      ? Math.max(0, Math.min(100, Math.round(analysisResult.priority_score)))
      : Math.round(di);
    const status = ['양호', '주의', '경고', '위험'].includes(analysisResult.status)
      ? analysisResult.status
      : di >= 75 ? '위험' : di >= 50 ? '경고' : di >= 25 ? '주의' : '양호';
    const keyFactor = String(analysisResult.key_factor || '분석 완료');

    // 5. DB 업데이트
    const { data: updatedMaterial, error: updateError } = await supabase
      .from('materials')
      .update({
        priority: ps,
        risk_level: status,
        ai_analysis: keyFactor,
        key_factor: keyFactor,
        deterioration_index: parseFloat(di.toFixed(2)),
        last_analyzed_at: new Date().toISOString(),
      })
      .eq('id', materialId)
      .select()
      .single();

    if (updateError) {
      console.error('DB Update Error:', JSON.stringify(updateError));
      throw new Error('분석 결과를 DB에 저장하는 중 오류가 발생했습니다: ' + JSON.stringify(updateError));
    }

    return NextResponse.json({ success: true, data: updatedMaterial });
  } catch (error: any) {
    console.error('Analyze API Error:', error.message || error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
