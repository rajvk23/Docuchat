var pdf_url = "";
var system_prompt = "Answer the query given in the input";

const text_form = document.getElementById('text_form');
const answer_field = document.getElementById('answer');
const get_history = document.getElementById('get_history');
const fileInput = document.getElementById('file-input');
const fileNameDisplay = document.getElementById('file-name');
const uploadStatus = document.getElementById('upload-status');
const activePdfName = document.getElementById('active-pdf-name');
const chatMessages = document.getElementById('chat-messages');

// Display filename when chosen
fileInput.addEventListener('change', function() {
    if (fileInput.files.length > 0) {
        fileNameDisplay.textContent = fileInput.files[0].name;
    } else {
        fileNameDisplay.textContent = "No file chosen";
    }
});

// PDF upload handler
document.getElementById('pdf_form').addEventListener('submit', function(event) {
    event.preventDefault();

    const file = fileInput.files[0];
    if(!file) {
        alert("Please select a PDF file first");
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);

    uploadStatus.textContent = "Uploading...";
    uploadStatus.className = "status-message";
    console.log("Uploading file...");

    fetch('http://127.0.0.1:5000/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => {
        if (!response.ok) throw new Error("Upload failed");
        return response.json();
    })
    .then(data => {
        console.log(data.message);
        pdf_url = data.pdf_url;
        uploadStatus.textContent = "Uploaded successfully!";
        uploadStatus.className = "status-message success";
        activePdfName.textContent = file.name;
        
        // Append a system message
        appendMessage('system', `<i class="fa-solid fa-circle-check"></i> Loaded document: <strong>${file.name}</strong>`);
    })
    .catch(error => {
        console.error("Upload error:", error);
        uploadStatus.textContent = "Upload failed. Please try again.";
        uploadStatus.className = "status-message error";
    });
});

// Function to append a message to the chat
function appendMessage(sender, text) {
    // If it's the first message, clear the welcome card
    const welcome = chatMessages.querySelector('.welcome-message');
    if (welcome) {
        chatMessages.innerHTML = '';
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `message-bubble ${sender}`;
    
    if (sender === 'system') {
        messageDiv.innerHTML = text;
    } else {
        messageDiv.textContent = text;
    }
    
    // Create random ID for easy replacement/updating
    const id = 'msg_' + Math.random().toString(36).substr(2, 9);
    messageDiv.setAttribute('id', id);
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    return id;
}

// Function to update an existing message (used for loading state)
function updateMessage(id, sender, text) {
    const msg = document.getElementById(id);
    if (msg) {
        msg.className = `message-bubble ${sender}`;
        msg.textContent = text;
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}

// Query form handler
text_form.addEventListener('submit', function(event) {
    event.preventDefault();

    const queryInput = document.getElementById('text_query');
    const query = queryInput.value.trim();

    if(!query) {
        return;
    }

    // Append user message
    appendMessage('user', query);
    queryInput.value = '';

    // Append thinking indicator
    const thinkingId = appendMessage('system', '<div class="spinner"></div><span>Thinking...</span>');

    const body = JSON.stringify({
        "query": query,
        "pdf_url": pdf_url,
        "system_prompt": system_prompt,
    });

    console.log("querying...");

    fetch(`http://127.0.0.1:5000/query`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: body,
    })
    .then(response => {
        if (!response.ok) throw new Error("Query failed");
        return response.json();
    })
    .then(data => {
        console.log(data);
        // Update thinking indicator with actual response
        updateMessage(thinkingId, 'ai', data.answer);
        if (answer_field) answer_field.textContent = data.answer; // keep fallback reference safe
    })
    .catch(error => {
        console.error("Query error:", error);
        updateMessage(thinkingId, 'system', '<span style="color: #ff4d4d;"><i class="fa-solid fa-circle-exclamation"></i> Error generating answer. Please ensure backend is running.</span>');
    });
});

// Render query history list
get_history.addEventListener('click', function(event) {
    event.preventDefault();

    console.log("Fetching history...");
    const historyDiv = document.getElementById('history');
    if (historyDiv) {
        historyDiv.innerHTML = '<div style="color: #888; text-align: center; padding: 1rem;"><div class="spinner" style="margin: 0 auto 0.5rem;"></div>Loading...</div>';
    }

    fetch(`http://127.0.0.1:5000/history`, {
        method: 'GET',
    })
    .then(response => response.json())
    .then(data => {
        console.log(data.message);
        if (historyDiv) {
            historyDiv.innerHTML = '';
            let historyList = [];
            try {
                historyList = typeof data.history === 'string' ? JSON.parse(data.history) : data.history;
            } catch (e) {
                console.error("Failed to parse history JSON", e);
                historyList = data.history;
            }
            
            if (Array.isArray(historyList)) {
                if (historyList.length === 0) {
                    historyDiv.innerHTML = '<div style="color: #888; text-align: center; padding: 1rem;">No history.</div>';
                    return;
                }
                
                // Show latest query first
                historyList.reverse().forEach(item => {
                    const itemDiv = document.createElement('div');
                    
                    // Extract filename from pdf_url path/URL
                    let displayFilename = "None";
                    if (item.pdf_url) {
                        displayFilename = item.pdf_url.split(/[/\\]/).pop();
                    }
                    
                    itemDiv.innerHTML = `
                        <div style="margin-bottom: 0.35rem; word-break: break-word;">
                            <strong>Q:</strong> ${item.query || ''}
                        </div>
                        <div style="color: #ccc; margin-bottom: 0.35rem; font-size: 0.8rem; word-break: break-word;">
                            <strong>A:</strong> ${item.answer || ''}
                        </div>
                        <div style="color: var(--text-muted); font-size: 0.75rem; display: flex; align-items: center; gap: 0.25rem;">
                            <i class="fa-solid fa-file-pdf" style="font-size: 0.7rem; color: #ff4d4d;"></i>
                            <span>${displayFilename}</span>
                        </div>
                    `;
                    historyDiv.appendChild(itemDiv);
                });
            } else {
                historyDiv.innerHTML = '<div style="color: #ff4d4d; padding: 0.5rem;">Failed to parse history.</div>';
            }
        }
    })
    .catch(error => {
        console.error("History fetch error:", error);
        if (historyDiv) {
            historyDiv.innerHTML = '<div style="color: #ff4d4d; padding: 0.5rem; text-align: center;">Error loading history.</div>';
        }
    });
});