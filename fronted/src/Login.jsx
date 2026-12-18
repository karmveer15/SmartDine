
import React, { useState } from 'react'

function Login({ onLogin }) {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')

    function handleLogin(e) {
        e.preventDefault()

        if (!username.trim() || !password.trim()) {
            alert('Please enter username and password')
            return
        }

        onLogin(username, password)
    }

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            background: '#f3f4f6'
        }}>
            <form onSubmit={handleLogin} style={{
                background: 'white',
                padding: '35px',
                borderRadius: '12px',
                width: '320px',
                boxShadow: '0 4px 15px #0002'
            }}>
                <h2 style={{ textAlign: 'center' }}>SmartDine Admin</h2>

                <input
                    placeholder="Username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    style={{ width: '100%', padding: '12px', marginBottom: '15px', boxSizing: 'border-box' }}
                />

                <input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    style={{ width: '100%', padding: '12px', marginBottom: '15px', boxSizing: 'border-box' }}
                />

                <button type="submit" style={{
                    width: '100%',
                    padding: '12px',
                    background: '#16a34a',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                }}>
                    Login
                </button>
            </form>
        </div>
    )
}

export default Login
