const API_KEY = '0b85d053594091c53594925ace7f7e7f3b82bca9693573524d34f0b6707a08b2';

async function testApi() {
  const url1 = `http://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList?serviceKey=${API_KEY}&pageNo=1&numOfRows=10&dataType=JSON&dataCd=ASOS&dateCd=HR&startDt=20240101&startHh=01&endDt=20240101&endHh=23&stnIds=108`;
  const url2 = `http://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList?serviceKey=${API_KEY}&pageNo=1&numOfRows=10&dataType=JSON&dataCd=ASOS&dateCd=HR&startDt=20240101&startHh=00&endDt=20240101&endHh=23&stnIds=108`;

  try {
    console.log("Testing endHh=23 (01~23)");
    let res1 = await fetch(url1);
    console.log("Result:", (await res1.text()).slice(0, 100));

    console.log("\nTesting endHh=23 (00~23)");
    let res2 = await fetch(url2);
    console.log("Result:", (await res2.text()).slice(0, 100));
  } catch (err) {
    console.error("Fetch Error:", err);
  }
}

testApi();
