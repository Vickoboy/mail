// mail/static/mail/inbox.js

document.addEventListener('DOMContentLoaded', function() {

  // Set up button event listeners
  document.querySelector('#inbox').addEventListener('click', () => load_mailbox('inbox'));
  document.querySelector('#sent').addEventListener('click', () => load_mailbox('sent'));
  document.querySelector('#archived').addEventListener('click', () => load_mailbox('archive'));
  document.querySelector('#compose').addEventListener('click', compose_email);

  // Submit handler for compose form
  document.querySelector('#compose-form').addEventListener('submit', send_email);

  // By default, load the inbox
  load_mailbox('inbox');
});

/* -------------------------
   VIEW SWITCHING FUNCTIONS
   ------------------------- */

function compose_email(preFill = {}) {
  // Show compose view and hide others
  document.querySelector('#emails-view').style.display = 'none';
  document.querySelector('#single-email-view')?.remove?.(); // remove any single email view if present
  document.querySelector('#compose-view').style.display = 'block';

  // Clear out composition fields or pre-fill if provided
  const recipients = document.querySelector('#compose-recipients');
  const subject = document.querySelector('#compose-subject');
  const body = document.querySelector('#compose-body');

  recipients.value = preFill.recipients || '';
  subject.value = preFill.subject || '';
  body.value = preFill.body || '';
}

function show_emails_view() {
  document.querySelector('#compose-view').style.display = 'none';
  document.querySelector('#emails-view').style.display = 'block';
  // remove single email view if exists
  const existing = document.querySelector('#single-email-view');
  if (existing) existing.remove();
}

/* -------------------------
   SEND EMAIL
   ------------------------- */

function send_email(event) {
  event.preventDefault();

  const recipients = document.querySelector('#compose-recipients').value;
  const subject = document.querySelector('#compose-subject').value;
  const body = document.querySelector('#compose-body').value;

  // POST to /emails
  fetch('/emails', {
    method: 'POST',
    body: JSON.stringify({
      recipients: recipients,
      subject: subject,
      body: body
    })
  })
  .then(response => response.json())
  .then(result => {
    // API returns either {message: ...} or {error: ...}
    if (result.error) {
      // show error to user
      alert(`Error: ${result.error}`);
    } else {
      // success -> load sent mailbox
      load_mailbox('sent');
    }
  })
  .catch(error => {
    console.error('Send email failed:', error);
    alert('An error occurred while sending email.');
  });
}

/* -------------------------
   LOAD MAILBOX
   ------------------------- */

function load_mailbox(mailbox) {
  show_emails_view();

  // Set mailbox title
  const view = document.querySelector('#emails-view');
  view.innerHTML = `<h3>${capitalize(mailbox)}</h3>`;

  // Fetch emails for mailbox
  fetch(`/emails/${mailbox}`)
  .then(response => response.json())
  .then(emails => {
    // If mailbox invalid, backend returns {error: ...}
    if (emails.error) {
      view.innerHTML += `<div class="error">Error: ${emails.error}</div>`;
      return;
    }

    // For each email create a box
    emails.forEach(email => {
      const emailDiv = document.createElement('div');
      emailDiv.className = 'email-summary';
      emailDiv.style.border = '1px solid #ccc';
      emailDiv.style.padding = '10px';
      emailDiv.style.margin = '5px 0';
      emailDiv.style.cursor = 'pointer';
      emailDiv.style.display = 'flex';
      emailDiv.style.justifyContent = 'space-between';
      emailDiv.style.alignItems = 'center';
      // background: white if unread, lightgray if read
      emailDiv.style.backgroundColor = email.read ? '#e9e9e9' : '#ffffff';

      // Left side: sender and subject
      const left = document.createElement('div');
      left.style.flex = '1';
      left.innerHTML = `<strong>${escapeHtml(display_sender_or_recipients(mailbox, email))}</strong>
                        &nbsp; &nbsp;
                        ${escapeHtml(email.subject)}`;

      // Right side: timestamp
      const right = document.createElement('div');
      right.textContent = email.timestamp;
      right.style.marginLeft = '10px';
      right.style.whiteSpace = 'nowrap';

      emailDiv.appendChild(left);
      emailDiv.appendChild(right);

      // Click handler to view email
      emailDiv.addEventListener('click', () => view_email(email.id, mailbox));

      view.appendChild(emailDiv);
    });

    if (emails.length === 0) {
      view.innerHTML += '<div>No emails.</div>';
    }
  })
  .catch(error => {
    console.error('Error loading mailbox:', error);
    view.innerHTML += '<div class="error">Could not load mailbox.</div>';
  });
}

/* -------------------------
   VIEW SINGLE EMAIL
   ------------------------- */

function view_email(email_id, currentMailbox = 'inbox') {
  // Hide mailbox/compose
  document.querySelector('#emails-view').style.display = 'none';
  document.querySelector('#compose-view').style.display = 'none';

  // Remove previous single email view if exists
  const prev = document.querySelector('#single-email-view');
  if (prev) prev.remove();

  // Create container for single email
  const container = document.createElement('div');
  container.id = 'single-email-view';
  container.style.padding = '15px';

  // Append to DOM (after the emails-view container)
  document.querySelector('body').appendChild(container);

  // Fetch the email data
  fetch(`/emails/${email_id}`)
  .then(response => {
    if (response.status === 404) {
      throw new Error('Email not found.');
    }
    return response.json();
  })
  .then(email => {
    // Mark as read (PUT)
    if (!email.read) {
      fetch(`/emails/${email_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          read: true
        })
      });
    }

    // Build display
    const header = document.createElement('div');
    header.innerHTML = `
      <div><strong>From:</strong> ${escapeHtml(email.sender)}</div>
      <div><strong>To:</strong> ${escapeHtml(email.recipients.join(', '))}</div>
      <div><strong>Subject:</strong> ${escapeHtml(email.subject)}</div>
      <div><strong>Timestamp:</strong> ${escapeHtml(email.timestamp)}</div>
      <hr>
    `;

    const body = document.createElement('div');
    body.style.whiteSpace = 'pre-wrap';
    body.style.marginTop = '10px';
    body.textContent = email.body;

    // Buttons container
    const btnContainer = document.createElement('div');
    btnContainer.style.marginTop = '10px';
    btnContainer.style.display = 'flex';
    btnContainer.style.gap = '10px';

    // Reply button: available for all mailboxes
    const replyBtn = document.createElement('button');
    replyBtn.className = 'btn';
    replyBtn.textContent = 'Reply';
    replyBtn.addEventListener('click', () => prepare_reply(email));
    btnContainer.appendChild(replyBtn);

    // Archive / Unarchive button: only for inbox/archive (not sent)
    if (currentMailbox !== 'sent') {
      const archiveBtn = document.createElement('button');
      archiveBtn.className = 'btn';
      archiveBtn.textContent = email.archived ? 'Unarchive' : 'Archive';
      archiveBtn.addEventListener('click', () => {
        fetch(`/emails/${email_id}`, {
          method: 'PUT',
          body: JSON.stringify({
            archived: !email.archived
          })
        })
        .then(() => {
          // After changing archive state, show inbox
          load_mailbox('inbox');
        });
      });
      btnContainer.appendChild(archiveBtn);
    }

    // Back button to mailbox
    const backBtn = document.createElement('button');
    backBtn.className = 'btn';
    backBtn.textContent = 'Back';
    backBtn.addEventListener('click', () => load_mailbox('inbox'));
    btnContainer.appendChild(backBtn);

    container.appendChild(header);
    container.appendChild(btnContainer);
    container.appendChild(body);

  })
  .catch(error => {
    container.innerHTML = `<div class="error">Error: ${escapeHtml(error.message)}</div>`;
  });
}

/* -------------------------
   PREPARE REPLY
   ------------------------- */

function prepare_reply(original_email) {
  // Pre-fill compose form per spec
  const recipients = original_email.sender;

  // Prepend "Re: " only if not already present (case-insensitive)
  let subject = original_email.subject || '';
  if (!/^re:\s*/i.test(subject)) {
    subject = `Re: ${subject}`;
  }

  // Body: On {timestamp} {sender} wrote:
  const body_prefill = `\n\nOn ${original_email.timestamp} ${original_email.sender} wrote:\n${original_email.body}`;

  // Switch to compose view with prefill
  compose_email({
    recipients: recipients,
    subject: subject,
    body: body_prefill
  });

  // Put cursor into body at the top (so the user can type above the quoted text)
  const bodyField = document.querySelector('#compose-body');
  if (bodyField) {
    // place caret at start
    bodyField.selectionStart = 0;
    bodyField.selectionEnd = 0;
    bodyField.focus();
  }
}

/* -------------------------
   UTILS
   ------------------------- */

function capitalize(s) {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Some mailboxes should display "Recipients" as summary (for Sent) or sender (others)
function display_sender_or_recipients(mailbox, email) {
  if (mailbox === 'sent') {
    return email.recipients.join(', ');
  }
  return email.sender;
}

// Minimal HTML-escape
function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
