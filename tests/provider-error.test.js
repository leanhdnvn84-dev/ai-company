import test from 'node:test';
import assert from 'node:assert/strict';
import {filterGeminiModels,providerError} from '../src/worker.js';

test('OpenAI quota error points to API billing',()=>{
  const error=providerError('openai',429,{error:{code:'insufficient_quota'}});
  assert.equal(error.status,429);
  assert.match(error.message,/Billing/);
});

test('OpenAI rate limit asks to wait without automatic retry',()=>{
  const error=providerError('openai',429,{error:{code:'rate_limit_exceeded'}});
  assert.equal(error.status,429);
  assert.match(error.message,/giới hạn tốc độ/);
});

test('Gemini missing model points to model configuration',()=>{
  const error=providerError('gemini',404,{error:{message:'models/gemini-x is not found'}});
  assert.equal(error.status,404);
  assert.match(error.message,/GEMINI_MODEL/);
});

test('Gemini picker lists only models supporting text generation',()=>{
  const models=filterGeminiModels([
    {name:'models/gemini-2.5-flash',displayName:'Flash',supportedGenerationMethods:['generateContent']},
    {name:'models/text-embedding-004',supportedGenerationMethods:['embedContent']},
    {name:'models/bad/name',supportedGenerationMethods:['generateContent']}
  ]);
  assert.deepEqual(models,[{id:'gemini-2.5-flash',name:'Flash'}]);
});

test('Anthropic invalid key and empty credit give actionable messages',()=>{
  assert.match(providerError('claude',401,{error:{type:'authentication_error'}}).message,/ANTHROPIC_API_KEY/);
  assert.match(providerError('claude',400,{error:{message:'Your credit balance is too low to access the Anthropic API.'}}).message,/Billing/);
  assert.match(providerError('claude',529,{error:{type:'overloaded_error'}}).message,/quá tải/);
});
