from typing import List, Dict
from fastapi import WebSocket
import json
import asyncio

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.admin_connections: List[WebSocket] = []
    
    async def connect(self, websocket: WebSocket, is_admin: bool = False):
        await websocket.accept()
        self.active_connections.append(websocket)
        if is_admin:
            self.admin_connections.append(websocket)
    
    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        if websocket in self.admin_connections:
            self.admin_connections.remove(websocket)
    
    async def broadcast(self, message: dict):
        """Broadcast to all connected clients"""
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Error broadcasting to client: {e}")
                disconnected.append(connection)
        
        # Clean up disconnected clients
        for conn in disconnected:
            self.disconnect(conn)
    
    async def notify_admins(self, message: dict):
        """Send notification only to admin users"""
        disconnected = []
        for connection in self.admin_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Error notifying admin: {e}")
                disconnected.append(connection)
        
        # Clean up disconnected admins
        for conn in disconnected:
            if conn in self.admin_connections:
                self.admin_connections.remove(conn)
            if conn in self.active_connections:
                self.active_connections.remove(conn)

manager = ConnectionManager()