const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI('AIzaSyBU1mONREZyvjsLle_73aLMWTLTGJbN9rA');

async function test(modelName) {
  const model = genAI.getGenerativeModel({ model: modelName });
  try {
    const result = await model.generateContent("hello");
    console.log(`${modelName} success:`, result.response.text().slice(0, 50));
  } catch (e) {
    console.error(`${modelName} error:`, e.message);
  }
}

test('gemini-2.5-flash');
test('gemini-flash-latest');
