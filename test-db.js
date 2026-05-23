const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://vaylgednmzzeiokaduwi.supabase.co';
const supabaseKey = 'sb_publishable_GhRrQGDqZgHf1Hua2RiRsw_4QPPg_cM';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data, error } = await supabase.from('materials').select('*');
  console.log('Materials:', data);
  if (error) console.error(error);
}
check();
