const API_URL = "http://localhost:5000/api";

async function apiRequest(method, path, body) {
    
    const headers = {};
    const token = localStorage.getItem("token");

    if (token){
        headers["Authorization"] = "Bearer " + token;
    }

    if(body){
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(API_URL + path, {
        method: method,
        headers: headers,
        body: body ? JSON.stringify(body) : undefined
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : null;

    if (!response.ok) {
        const error = new Error("Ошибка запроса "+ response.status);
        error.status = response.status;
        error.data = data;
        throw error;
        
    }

    return data;
}